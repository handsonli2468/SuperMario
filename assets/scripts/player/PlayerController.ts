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
    public smallColliderWidth: number = 28;

    @property
    public smallColliderHeight: number = 34;

    @property
    public smallColliderOffsetY: number = 17;

    @property
    public bigColliderWidth: number = 30;

    @property
    public bigColliderHeight: number = 62;

    @property
    public bigColliderOffsetY: number = 31;

    @property
    public preserveFeetOnFormChange: boolean = true;

    @property
    public resizeColliderOnFormChange: boolean = false;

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
    private initialPosition: cc.Vec2 = cc.v2(0, 0);
    private enemyDamageGraceTimer: number = 0;

    protected onLoad(): void {
        this.rigidBody = this.getComponent(cc.RigidBody);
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
        if (this.form === PlayerForm.Big) {
            return;
        }

        this.form = PlayerForm.Big;
        EventBus.emit(GameEvent.PlayerPoweredUp, this.form);
        this.updateColliderForForm();
        this.applyVisualFootAlignment();
        this.playCurrentAnimation();
    }

    public hurt(): void {
        if (this.enemyDamageGraceTimer > 0) {
            return;
        }

        if (this.isDead || this.isInvincible) {
            return;
        }

        if (this.form === PlayerForm.Big) {
            this.form = PlayerForm.Small;
            this.isInvincible = true;
            this.updateColliderForForm();
            this.applyVisualFootAlignment();
            this.playCurrentAnimation();

            if (this.animator) {
                this.animator.playHurtBlink(this.invincibleSeconds);
            }

            this.scheduleOnce(() => {
                this.isInvincible = false;
            }, this.invincibleSeconds);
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
        this.resetInputState();
        this.clearGroundContacts();
        this.setVelocity(0, this.jumpSpeed * 0.45);
        this.state = PlayerMoveState.Dead;
        this.playCurrentAnimation();

        if (GameManager.instance) {
            GameManager.instance.loseLife();

            if (GameManager.instance.getState() === GameState.GameOver) {
                return;
            }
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
        this.resetInputState();
        this.clearGroundContacts();
        this.enemyDamageGraceTimer = 0;
        this.isDead = false;
        this.isControlEnabled = true;
        this.isInvincible = true;
        this.updateColliderForForm();
        this.applyVisualFootAlignment();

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

    public bounceFromEnemy(bounceSpeed: number): void {
        if (!this.rigidBody || this.isDead) {
            return;
        }

        this.enemyDamageGraceTimer = this.enemyDamageGraceSeconds;
        this.setVelocity(this.rigidBody.linearVelocity.x, bounceSpeed);
        this.clearGroundContacts();
    }

    public isGrounded(): boolean {
        return this.groundContacts.length > 0;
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
        return this.isControlEnabled && this.isGamePlaying();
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

        if (!this.resizeColliderOnFormChange) {
            this.collider.friction = this.colliderFriction;
            this.collider.apply();
            return;
        }

        var previousBottom = this.getColliderBottomWorldY();

        if (this.form === PlayerForm.Big) {
            this.collider.size = cc.size(this.bigColliderWidth, this.bigColliderHeight);
            this.collider.offset = cc.v2(0, this.bigColliderOffsetY);
        } else {
            this.collider.size = cc.size(this.smallColliderWidth, this.smallColliderHeight);
            this.collider.offset = cc.v2(0, this.smallColliderOffsetY);
        }

        this.collider.friction = this.colliderFriction;
        this.collider.apply();

        if (this.preserveFeetOnFormChange) {
            var nextBottom = this.getColliderBottomWorldY();
            var deltaY = previousBottom - nextBottom;

            if (this.rigidBody) {
                this.rigidBody.linearVelocity = cc.v2(this.rigidBody.linearVelocity.x, Math.max(0, this.rigidBody.linearVelocity.y));
            }

            this.node.y += deltaY;
        }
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
            this.smallCollider.size = cc.size(this.smallColliderWidth, this.smallColliderHeight);
            this.smallCollider.offset = cc.v2(0, this.smallColliderOffsetY);
            this.smallCollider.friction = this.colliderFriction;
            this.smallCollider.enabled = this.form === PlayerForm.Small;
            this.smallCollider.apply();
        }

        if (this.bigCollider) {
            this.bigCollider.size = cc.size(this.bigColliderWidth, this.bigColliderHeight);
            this.bigCollider.offset = cc.v2(0, this.bigColliderOffsetY);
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
        var colliderBottomLocalY = activeCollider.offset.y - activeCollider.size.height * 0.5;
        var visualAnchorToBottom = visualHeight * this.visualNode.anchorY;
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
        if (this.form === PlayerForm.Big && this.bigCollider) {
            return this.bigCollider;
        }

        if (this.smallCollider) {
            return this.smallCollider;
        }

        return this.collider;
    }
}
