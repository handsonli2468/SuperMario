import AudioManager from "../audio/AudioManager";
import EventBus, { GameEvent } from "../core/EventBus";
import GameConfig, { GameState } from "../core/GameConfig";
import GameManager from "../core/GameManager";
import PlayerAnimator from "./PlayerAnimator";
import { PlayerForm, PlayerMoveState } from "./PlayerState";

const { ccclass, property } = cc._decorator;

@ccclass
export default class PlayerController extends cc.Component {
    @property
    public moveSpeed: number = GameConfig.PLAYER_MOVE_SPEED;

    @property
    public jumpSpeed: number = GameConfig.PLAYER_JUMP_SPEED;

    @property
    public invincibleSeconds: number = GameConfig.PLAYER_INVINCIBLE_SECONDS;

    @property
    public respawnDelay: number = GameConfig.PLAYER_RESPAWN_DELAY;

    @property(cc.Node)
    public spawnPoint: cc.Node = null;

    @property(PlayerAnimator)
    public animator: PlayerAnimator = null;

    @property(cc.Node)
    public visualNode: cc.Node = null;

    @property(cc.PhysicsBoxCollider)
    public smallCollider: cc.PhysicsBoxCollider = null;

    @property(cc.PhysicsBoxCollider)
    public bigCollider: cc.PhysicsBoxCollider = null;

    @property
    public preserveFeetOnFormChange: boolean = true;

    @property
    public colliderFriction: number = 0;

    @property
    public smallVisualFootOffsetY: number = 0;

    @property
    public bigVisualFootOffsetY: number = 0;

    @property
    public enemyDamageGraceSeconds: number = 0.18;

    @property
    public maxHorizontalSpeed: number = 220;

    @property
    public controlEnabledByGameState: boolean = true;

    @property
    public syncNodeSizeToCollider: boolean = true;

    @property
    public groundContactToleranceY: number = 6;

    @property
    public powerUpTransformDuration: number = 0.75;

    @property
    public powerDownTransformDuration: number = 0.55;

    @property
    public finalDeathBounceSpeed: number = 520;

    @property
    public finalDeathGravityScale: number = 1;

    @property
    public finalDeathGameOverDelay: number = 1.4;

    private rigidBody: cc.RigidBody = null;
    private collider: cc.PhysicsBoxCollider = null;
    private moveDirection: number = 0;
    private isLeftPressed: boolean = false;
    private isRightPressed: boolean = false;
    private facingDirection: number = 1;
    private groundContacts: cc.PhysicsCollider[] = [];
    private form: PlayerForm = PlayerForm.Small;
    private state: PlayerMoveState = PlayerMoveState.Idle;
    private isControlEnabled: boolean = true;
    private isInvincible: boolean = false;
    private isDead: boolean = false;
    private isTransforming: boolean = false;
    private controlEnabledBeforeTransform: boolean = true;
    private originalGravityScale: number = 1;
    private initialPosition: cc.Vec2 = cc.v2(0, 0);
    private enemyDamageGraceTimer: number = 0;

    protected onLoad(): void {
        this.rigidBody = this.getComponent(cc.RigidBody);
        this.originalGravityScale = this.rigidBody ? this.rigidBody.gravityScale : 1;
        this.smallCollider = this.smallCollider || this.getComponent(cc.PhysicsBoxCollider);
        this.collider = this.smallCollider;

        this.configureFormColliders();

        if (!this.animator) {
            this.animator = this.getComponent(PlayerAnimator);
        }

        if (!this.visualNode && this.animator) {
            this.visualNode = this.animator.node;
        }

        this.applyVisualFootAlignment();

        this.initialPosition = this.spawnPoint ? this.spawnPoint.position : this.node.position;
        cc.systemEvent.on(cc.SystemEvent.EventType.KEY_DOWN, this.onKeyDown, this);
        cc.systemEvent.on(cc.SystemEvent.EventType.KEY_UP, this.onKeyUp, this);
    }

    protected onDestroy(): void {
        cc.systemEvent.off(cc.SystemEvent.EventType.KEY_DOWN, this.onKeyDown, this);
        cc.systemEvent.off(cc.SystemEvent.EventType.KEY_UP, this.onKeyUp, this);
    }

    protected update(dt: number): void {
        if (this.enemyDamageGraceTimer > 0) {
            this.enemyDamageGraceTimer = Math.max(0, this.enemyDamageGraceTimer - dt);
        }

        if (this.isDead) {
            return;
        }

        if (this.isTransforming) {
            this.stopMovement();
            return;
        }

        if (!this.isGamePlaying()) {
            this.stopMovement();
            this.updateMoveState();
            return;
        }

        if (this.node.y < GameConfig.DEATH_Y) {
            this.dieAndRespawn();
            return;
        }

        this.updateVelocity();
        this.updateMoveState();
    }

    protected lateUpdate(): void {
        this.applyVisualFootAlignment();
    }

    public setSpawnPoint(spawnPoint: cc.Node): void {
        this.spawnPoint = spawnPoint;
        this.initialPosition = spawnPoint ? spawnPoint.position : this.initialPosition;
    }

    public setControlEnabled(enabled: boolean): void {
        this.isControlEnabled = enabled;

        if (!enabled) {
            this.resetInputState();
            this.stopMovement();
        }
    }

    public stopMovement(): void {
        if (this.rigidBody) {
            this.setVelocity(0, this.rigidBody.linearVelocity.y);
        }
    }

    public clampLeftBoundary(leftWorldX: number): void {
        var bodyLeft = this.getBodyWorldLeftX();
        if (bodyLeft >= leftWorldX) {
            return;
        }

        var parent = this.node.parent;
        var nodeWorld = this.node.convertToWorldSpaceAR(cc.Vec2.ZERO);
        var targetWorld = cc.v2(nodeWorld.x + leftWorldX - bodyLeft, nodeWorld.y);
        var targetLocal = parent ? parent.convertToNodeSpaceAR(targetWorld) : targetWorld;
        this.node.x = targetLocal.x;

        if (this.rigidBody && this.rigidBody.linearVelocity.x < 0) {
            this.setVelocity(0, this.rigidBody.linearVelocity.y);
        }
    }

    public powerUp(): void {
        if (this.form === PlayerForm.Big || this.isTransforming || this.isDead) {
            return;
        }

        this.isTransforming = true;
        this.controlEnabledBeforeTransform = this.isControlEnabled;
        this.isControlEnabled = false;
        this.resetInputState();
        this.clearGroundContacts();
        this.setVelocity(0, 0);
        EventBus.emit(GameEvent.PlayerPowerUpStarted, this);

        if (this.animator) {
            this.animator.playPowerUpTransform(this.powerUpTransformDuration, () => {
                this.finishPowerUpTransform();
            });
            return;
        }

        this.scheduleOnce(() => {
            this.finishPowerUpTransform();
        }, this.powerUpTransformDuration);
    }

    public hurt(): void {
        if (this.isTransforming) {
            return;
        }

        if (this.enemyDamageGraceTimer > 0) {
            return;
        }

        if (this.isDead || this.isInvincible) {
            return;
        }

        if (this.form === PlayerForm.Big) {
            this.startPowerDownTransform();
            return;
        }

        this.dieAndRespawn();
    }

    public dieAndRespawn(): void {
        if (this.isDead) {
            return;
        }

        this.isDead = true;
        this.isControlEnabled = false;
        this.enemyDamageGraceTimer = 0;
        if (this.isTransforming) {
            this.isTransforming = false;
            EventBus.emit(GameEvent.PlayerPowerUpFinished, this);
        }
        this.resetInputState();
        this.clearGroundContacts();
        this.state = PlayerMoveState.Dead;
        this.playCurrentAnimation();
        this.disablePhysicsCollisionsForDeath();

        if (GameManager.instance && GameManager.instance.getLife() <= 1) {
            this.playFinalDeathAnimation();
            return;
        }

        this.setVelocity(0, this.jumpSpeed * 0.45);

        if (GameManager.instance) {
            GameManager.instance.loseLife();
        }

        this.scheduleOnce(() => {
            this.respawn();
        }, this.respawnDelay);
    }

    public respawn(): void {
        if (GameManager.instance && GameManager.instance.getState() === GameState.GameOver) {
            return;
        }

        var spawnPosition = this.spawnPoint ? this.spawnPoint.position : this.initialPosition;
        this.node.position = spawnPosition;
        this.setVelocity(0, 0);
        this.form = PlayerForm.Small;
        this.isTransforming = false;
        this.resetInputState();
        this.clearGroundContacts();
        this.enemyDamageGraceTimer = 0;
        this.isDead = false;
        this.state = PlayerMoveState.Idle;
        this.isControlEnabled = true;
        this.isInvincible = true;
        this.restorePhysicsAfterDeath();
        this.updateColliderForForm();
        this.applyVisualFootAlignment();
        this.playCurrentAnimation();

        EventBus.emit(GameEvent.PlayerRespawned, this.node.position);

        if (this.animator) {
            this.animator.playHurtBlink(this.invincibleSeconds);
        }

        this.scheduleOnce(() => {
            this.isInvincible = false;
        }, this.invincibleSeconds);
    }

    public isFalling(): boolean {
        if (!this.rigidBody) {
            return false;
        }

        return this.rigidBody.linearVelocity.y < -1;
    }

    public isMovingUp(): boolean {
        if (!this.rigidBody) {
            return false;
        }

        return this.rigidBody.linearVelocity.y > 1;
    }

    public canInteractWithEnemies(): boolean {
        return !this.isDead && !this.isTransforming;
    }

    public canStompEnemies(): boolean {
        return this.canInteractWithEnemies();
    }

    public bounceFromEnemy(bounceSpeed: number): void {
        if (!this.rigidBody || this.isDead) {
            return;
        }

        this.enemyDamageGraceTimer = this.enemyDamageGraceSeconds;
        this.setVelocity(this.rigidBody.linearVelocity.x, bounceSpeed);
        this.clearGroundContacts();
    }

    public isGrounded(): boolean {
        return this.groundContacts.length > 0 || this.isStandingOnGroundByProbe();
    }

    public getForm(): PlayerForm {
        return this.form;
    }

    public getMoveState(): PlayerMoveState {
        return this.state;
    }

    public getFeetWorldY(): number {
        return this.getColliderBottomWorldY();
    }

    public getBodyWorldLeftX(): number {
        var collider = this.getActiveCollider();
        if (!collider) {
            return this.node.convertToWorldSpaceAR(cc.Vec2.ZERO).x;
        }

        var localLeft = cc.v2(collider.offset.x - collider.size.width * 0.5, collider.offset.y);
        return this.node.convertToWorldSpaceAR(localLeft).x;
    }

    public getBodyWorldRightX(): number {
        var collider = this.getActiveCollider();
        if (!collider) {
            return this.node.convertToWorldSpaceAR(cc.Vec2.ZERO).x;
        }

        var localRight = cc.v2(collider.offset.x + collider.size.width * 0.5, collider.offset.y);
        return this.node.convertToWorldSpaceAR(localRight).x;
    }

    public getBodyWorldCenterX(): number {
        var collider = this.getActiveCollider();
        if (!collider) {
            return this.node.convertToWorldSpaceAR(cc.Vec2.ZERO).x;
        }

        return this.node.convertToWorldSpaceAR(cc.v2(collider.offset.x, collider.offset.y)).x;
    }

    protected onBeginContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isGroundCollider(otherCollider)) {
            if (this.isStandingContact(contact, otherCollider)) {
                this.addGroundContact(otherCollider);
            }
        }
    }

    protected onEndContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isGroundCollider(otherCollider)) {
            this.removeGroundContact(otherCollider);
        }
    }

    protected onPreSolve(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isGroundCollider(otherCollider)) {
            contact.setFriction(0);
        }
    }

    private onKeyDown(event: cc.Event.EventKeyboard): void {
        if (!this.canAcceptInput()) {
            return;
        }

        switch (event.keyCode) {
            case cc.macro.KEY.left:
            case cc.macro.KEY.a:
                this.isLeftPressed = true;
                this.refreshMoveDirection();
                break;
            case cc.macro.KEY.right:
            case cc.macro.KEY.d:
                this.isRightPressed = true;
                this.refreshMoveDirection();
                break;
            case cc.macro.KEY.up:
            case cc.macro.KEY.w:
            case cc.macro.KEY.space:
                this.jump();
                break;
        }
    }

    private onKeyUp(event: cc.Event.EventKeyboard): void {
        switch (event.keyCode) {
            case cc.macro.KEY.left:
            case cc.macro.KEY.a:
                this.isLeftPressed = false;
                this.refreshMoveDirection();
                break;
            case cc.macro.KEY.right:
            case cc.macro.KEY.d:
                this.isRightPressed = false;
                this.refreshMoveDirection();
                break;
        }
    }

    private jump(): void {
        if (!this.canAcceptInput() || !this.isGrounded() || !this.rigidBody || this.isDead) {
            return;
        }

        this.setVelocity(this.rigidBody.linearVelocity.x, this.jumpSpeed);
        this.clearGroundContacts();

        if (AudioManager.instance) {
            AudioManager.instance.playJump();
        }
    }

    private updateVelocity(): void {
        if (!this.rigidBody || !this.canAcceptInput()) {
            return;
        }

        var targetSpeed = this.moveDirection * this.moveSpeed;
        targetSpeed = cc.misc.clampf(targetSpeed, -this.maxHorizontalSpeed, this.maxHorizontalSpeed);
        this.setVelocity(targetSpeed, this.rigidBody.linearVelocity.y);
    }

    private refreshMoveDirection(): void {
        if (this.isLeftPressed === this.isRightPressed) {
            this.moveDirection = 0;
            return;
        }

        this.moveDirection = this.isLeftPressed ? -1 : 1;
        this.facingDirection = this.moveDirection;
    }

    private resetInputState(): void {
        this.isLeftPressed = false;
        this.isRightPressed = false;
        this.moveDirection = 0;
    }

    private addGroundContact(collider: cc.PhysicsCollider): void {
        if (this.groundContacts.indexOf(collider) === -1) {
            this.groundContacts.push(collider);
        }
    }

    private removeGroundContact(collider: cc.PhysicsCollider): void {
        var index = this.groundContacts.indexOf(collider);
        if (index !== -1) {
            this.groundContacts.splice(index, 1);
        }
    }

    private clearGroundContacts(): void {
        this.groundContacts.length = 0;
    }

    private isStandingOnGroundByProbe(): boolean {
        var activeCollider = this.getActiveCollider();
        var scene = cc.director.getScene();
        if (!activeCollider || !scene || this.isDead) {
            return false;
        }

        var playerLeft = this.getBodyWorldLeftX();
        var playerRight = this.getBodyWorldRightX();
        var feetY = this.getFeetWorldY();
        var colliders = scene.getComponentsInChildren(cc.PhysicsBoxCollider);

        for (var i = 0; i < colliders.length; i++) {
            var collider = colliders[i];
            if (!collider || !collider.enabled || collider === this.smallCollider || collider === this.bigCollider) {
                continue;
            }

            if (!this.isGroundCollider(collider)) {
                continue;
            }

            var topY = this.getBoxColliderTopWorldY(collider);
            if (feetY < topY - 1 || feetY > topY + this.groundContactToleranceY) {
                continue;
            }

            var leftX = this.getBoxColliderLeftWorldX(collider);
            var rightX = this.getBoxColliderRightWorldX(collider);
            if (playerRight >= leftX + 1 && playerLeft <= rightX - 1) {
                return true;
            }
        }

        return false;
    }

    private updateMoveState(): void {
        if (!this.rigidBody) {
            return;
        }

        if (!this.isGrounded()) {
            this.state = this.rigidBody.linearVelocity.y > 0 ? PlayerMoveState.Jump : PlayerMoveState.Fall;
        } else if (this.moveDirection !== 0) {
            this.state = PlayerMoveState.Run;
        } else {
            this.state = PlayerMoveState.Idle;
        }

        this.playCurrentAnimation();
    }

    private playCurrentAnimation(): void {
        if (this.animator) {
            this.animator.play(this.state, this.form, this.facingDirection);
            this.applyVisualFootAlignment();
        }
    }

    private setVelocity(x: number, y: number): void {
        if (this.rigidBody) {
            var clampedX = cc.misc.clampf(x, -this.maxHorizontalSpeed, this.maxHorizontalSpeed);
            this.rigidBody.linearVelocity = cc.v2(clampedX, y);
        }
    }

    private canAcceptInput(): boolean {
        return this.isControlEnabled && !this.isTransforming && this.isGamePlaying();
    }

    private isGamePlaying(): boolean {
        if (!this.controlEnabledByGameState || !GameManager.instance) {
            return true;
        }

        return GameManager.instance.getState() === GameState.Playing;
    }

    private isGroundCollider(collider: cc.PhysicsCollider): boolean {
        if (!collider || !collider.node) {
            return false;
        }

        return collider.node.group === GameConfig.GROUP_GROUND || collider.node.group === GameConfig.GROUP_BLOCK;
    }

    private isStandingContact(contact: cc.PhysicsContact, otherCollider: cc.PhysicsCollider): boolean {
        var worldManifold = contact.getWorldManifold();
        if (worldManifold.normal.y < -0.5) {
            return true;
        }

        if (this.rigidBody && this.rigidBody.linearVelocity.y > 2) {
            return false;
        }

        var boxCollider = otherCollider as cc.PhysicsBoxCollider;
        if (!boxCollider || !boxCollider.size) {
            return false;
        }

        var topLocal = cc.v2(boxCollider.offset.x, boxCollider.offset.y + boxCollider.size.height * 0.5);
        var otherTopY = otherCollider.node.convertToWorldSpaceAR(topLocal).y;
        var feetY = this.getFeetWorldY();
        return feetY >= otherTopY - 1 && feetY <= otherTopY + this.groundContactToleranceY;
    }

    private getBoxColliderTopWorldY(collider: cc.PhysicsBoxCollider): number {
        var topLocal = cc.v2(collider.offset.x, collider.offset.y + collider.size.height * 0.5);
        return collider.node.convertToWorldSpaceAR(topLocal).y;
    }

    private getBoxColliderLeftWorldX(collider: cc.PhysicsBoxCollider): number {
        var leftLocal = cc.v2(collider.offset.x - collider.size.width * 0.5, collider.offset.y);
        return collider.node.convertToWorldSpaceAR(leftLocal).x;
    }

    private getBoxColliderRightWorldX(collider: cc.PhysicsBoxCollider): number {
        var rightLocal = cc.v2(collider.offset.x + collider.size.width * 0.5, collider.offset.y);
        return collider.node.convertToWorldSpaceAR(rightLocal).x;
    }

    private updateColliderForForm(): void {
        if (!this.smallCollider && !this.bigCollider) {
            return;
        }

        if (this.hasSeparateFormColliders()) {
            this.switchFormCollider();
            return;
        }

        this.collider = this.smallCollider;
        if (!this.collider) {
            return;
        }

        this.collider.friction = this.colliderFriction;
        this.collider.apply();
    }

    private getColliderBottomWorldY(): number {
        var activeCollider = this.getActiveCollider();
        if (!activeCollider) {
            return this.node.convertToWorldSpaceAR(cc.Vec2.ZERO).y;
        }

        var localBottom = cc.v2(activeCollider.offset.x, activeCollider.offset.y - activeCollider.size.height * 0.5);
        return this.node.convertToWorldSpaceAR(localBottom).y;
    }

    private configureFormColliders(): void {
        if (this.smallCollider) {
            this.smallCollider.friction = this.colliderFriction;
            this.smallCollider.enabled = this.form === PlayerForm.Small;
            this.smallCollider.apply();
        }

        if (this.bigCollider) {
            this.bigCollider.friction = this.colliderFriction;
            this.bigCollider.enabled = this.form === PlayerForm.Big;
            this.bigCollider.apply();
        }

        this.collider = this.getActiveCollider();
        this.syncNodeSizeWithCollider();
    }

    private hasSeparateFormColliders(): boolean {
        return !!this.smallCollider && !!this.bigCollider && this.smallCollider !== this.bigCollider;
    }

    private switchFormCollider(): void {
        var previousBottom = this.getColliderBottomWorldY();
        var nextCollider = this.form === PlayerForm.Big ? this.bigCollider : this.smallCollider;

        if (this.smallCollider) {
            this.smallCollider.enabled = false;
        }

        if (this.bigCollider) {
            this.bigCollider.enabled = false;
        }

        this.collider = nextCollider;

        if (this.collider) {
            this.collider.enabled = true;
            this.collider.friction = this.colliderFriction;
            this.collider.apply();
        }

        if (this.preserveFeetOnFormChange && this.collider) {
            var nextBottom = this.getColliderBottomWorldY();
            this.node.y += previousBottom - nextBottom;
        }

        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.v2(this.rigidBody.linearVelocity.x, Math.max(0, this.rigidBody.linearVelocity.y));
        }

        this.syncNodeSizeWithCollider();
    }

    private applyVisualFootAlignment(): void {
        if (!this.visualNode) {
            return;
        }

        var activeCollider = this.getActiveCollider();
        if (!activeCollider) {
            return;
        }

        var visualHeight = this.visualNode.height || this.node.height || activeCollider.size.height;
        var visualScaleY = Math.abs(this.visualNode.scaleY || 1);
        var colliderBottomLocalY = activeCollider.offset.y - activeCollider.size.height * 0.5;
        var visualAnchorToBottom = visualHeight * this.visualNode.anchorY * visualScaleY;
        var manualOffset = this.form === PlayerForm.Big ? this.bigVisualFootOffsetY : this.smallVisualFootOffsetY;
        this.visualNode.y = colliderBottomLocalY + visualAnchorToBottom + manualOffset;
    }

    private syncNodeSizeWithCollider(): void {
        if (!this.syncNodeSizeToCollider) {
            return;
        }

        var activeCollider = this.getActiveCollider();
        if (activeCollider) {
            this.node.setContentSize(activeCollider.size);
        }
    }

    private getActiveCollider(): cc.PhysicsBoxCollider {
        if (this.isDead && this.smallCollider) {
            return this.smallCollider;
        }

        if (this.form === PlayerForm.Big && this.bigCollider) {
            return this.bigCollider;
        }

        if (this.smallCollider) {
            return this.smallCollider;
        }

        return this.collider;
    }

    private startPowerDownTransform(): void {
        this.isTransforming = true;
        this.controlEnabledBeforeTransform = this.isControlEnabled;
        this.isControlEnabled = false;
        this.resetInputState();
        this.clearGroundContacts();
        this.setVelocity(0, 0);
        EventBus.emit(GameEvent.PlayerPowerUpStarted, this);

        if (this.animator) {
            this.animator.playPowerDownTransform(this.powerDownTransformDuration, () => {
                this.finishPowerDownTransform();
            });
            return;
        }

        this.scheduleOnce(() => {
            this.finishPowerDownTransform();
        }, this.powerDownTransformDuration);
    }

    private finishPowerDownTransform(): void {
        if (!cc.isValid(this.node) || this.isDead) {
            this.isTransforming = false;
            EventBus.emit(GameEvent.PlayerPowerUpFinished, this);
            return;
        }

        this.form = PlayerForm.Small;
        this.updateColliderForForm();
        this.applyVisualFootAlignment();
        this.isTransforming = false;
        this.isControlEnabled = this.controlEnabledBeforeTransform;
        this.isInvincible = true;
        EventBus.emit(GameEvent.PlayerPowerUpFinished, this);
        this.playCurrentAnimation();

        if (this.animator) {
            this.animator.playHurtBlink(this.invincibleSeconds);
        }

        this.scheduleOnce(() => {
            this.isInvincible = false;
        }, this.invincibleSeconds);
    }

    private playFinalDeathAnimation(): void {
        this.isTransforming = false;
        EventBus.emit(GameEvent.PlayerPowerUpFinished, this);
        this.disablePhysicsCollisionsForDeath();

        if (this.rigidBody) {
            this.rigidBody.gravityScale = this.finalDeathGravityScale;
            this.rigidBody.linearVelocity = cc.v2(0, this.finalDeathBounceSpeed);
        }

        this.scheduleOnce(() => {
            if (GameManager.instance) {
                GameManager.instance.loseLife();
            }
        }, this.finalDeathGameOverDelay);
    }

    private disablePhysicsCollisionsForDeath(): void {
        if (this.smallCollider) {
            this.smallCollider.enabled = false;
            this.smallCollider.apply();
        }

        if (this.bigCollider) {
            this.bigCollider.enabled = false;
            this.bigCollider.apply();
        }

        if (this.rigidBody) {
            this.rigidBody.enabledContactListener = false;
        }
    }

    private restorePhysicsAfterDeath(): void {
        if (this.rigidBody) {
            this.rigidBody.enabledContactListener = true;
            this.rigidBody.gravityScale = this.originalGravityScale;
        }
    }

    private finishPowerUpTransform(): void {
        if (!cc.isValid(this.node)) {
            EventBus.emit(GameEvent.PlayerPowerUpFinished, this);
            return;
        }

        if (this.isDead) {
            this.isTransforming = false;
            EventBus.emit(GameEvent.PlayerPowerUpFinished, this);
            return;
        }

        this.form = PlayerForm.Big;
        this.updateColliderForForm();
        this.applyVisualFootAlignment();
        this.isTransforming = false;
        this.isControlEnabled = this.controlEnabledBeforeTransform;
        EventBus.emit(GameEvent.PlayerPoweredUp, this.form);
        EventBus.emit(GameEvent.PlayerPowerUpFinished, this);
        this.playCurrentAnimation();
    }
}
