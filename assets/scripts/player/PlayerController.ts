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

    private rigidBody: cc.RigidBody = null;
    private collider: cc.PhysicsBoxCollider = null;
    private moveDirection: number = 0;
    private facingDirection: number = 1;
    private groundContactCount: number = 0;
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

        if (this.node.y < GameConfig.DEATH_Y) {
            this.dieAndRespawn();
            return;
        }

        this.updateVelocity();
        this.updateMoveState();
    }

    public setSpawnPoint(spawnPoint: cc.Node): void {
        this.spawnPoint = spawnPoint;
        this.initialPosition = spawnPoint ? spawnPoint.position : this.initialPosition;
    }

    public powerUp(): void {
        if (this.form === PlayerForm.Big) {
            return;
        }

        this.form = PlayerForm.Big;
        EventBus.emit(GameEvent.PlayerPoweredUp, this.form);
        var wasGrounded = this.isGrounded();
        this.updateColliderForForm();
        this.groundContactCount = wasGrounded ? 1 : 0;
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
            var wasGrounded = this.isGrounded();
            this.updateColliderForForm();
            this.groundContactCount = wasGrounded ? 1 : 0;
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
        this.moveDirection = 0;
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
        this.groundContactCount = 0;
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
        this.groundContactCount = 0;
    }

    public isGrounded(): boolean {
        return this.groundContactCount > 0;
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
            var worldManifold = contact.getWorldManifold();
            if (worldManifold.normal.y < -0.5) {
                this.groundContactCount++;
            }
        }
    }

    protected onEndContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isGroundCollider(otherCollider)) {
            this.groundContactCount = Math.max(0, this.groundContactCount - 1);
        }
    }

    protected onPreSolve(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isGroundCollider(otherCollider)) {
            contact.setFriction(0);
        }
    }

    private onKeyDown(event: cc.Event.EventKeyboard): void {
        if (!this.isControlEnabled) {
            return;
        }

        switch (event.keyCode) {
            case cc.macro.KEY.left:
            case cc.macro.KEY.a:
                this.moveDirection = -1;
                this.facingDirection = -1;
                break;
            case cc.macro.KEY.right:
            case cc.macro.KEY.d:
                this.moveDirection = 1;
                this.facingDirection = 1;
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
                if (this.moveDirection < 0) {
                    this.moveDirection = 0;
                }
                break;
            case cc.macro.KEY.right:
            case cc.macro.KEY.d:
                if (this.moveDirection > 0) {
                    this.moveDirection = 0;
                }
                break;
        }
    }

    private jump(): void {
        if (!this.isGrounded() || !this.rigidBody || this.isDead) {
            return;
        }

        this.setVelocity(this.rigidBody.linearVelocity.x, this.jumpSpeed);
        this.groundContactCount = 0;

        if (AudioManager.instance) {
            AudioManager.instance.playJump();
        }
    }

    private updateVelocity(): void {
        if (!this.rigidBody || !this.isControlEnabled) {
            return;
        }

        this.setVelocity(this.moveDirection * this.moveSpeed, this.rigidBody.linearVelocity.y);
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
        }
    }

    private setVelocity(x: number, y: number): void {
        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.v2(x, y);
        }
    }

    private isGroundCollider(collider: cc.PhysicsCollider): boolean {
        if (!collider || !collider.node) {
            return false;
        }

        return collider.node.group === GameConfig.GROUP_GROUND || collider.node.group === GameConfig.GROUP_BLOCK;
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
