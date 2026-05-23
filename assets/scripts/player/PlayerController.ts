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

    protected onLoad(): void {
        this.rigidBody = this.getComponent(cc.RigidBody);
        this.collider = this.getComponent(cc.PhysicsBoxCollider);

        if (!this.animator) {
            this.animator = this.getComponent(PlayerAnimator);
        }

        this.initialPosition = this.spawnPoint ? this.spawnPoint.position : this.node.position;
        cc.systemEvent.on(cc.SystemEvent.EventType.KEY_DOWN, this.onKeyDown, this);
        cc.systemEvent.on(cc.SystemEvent.EventType.KEY_UP, this.onKeyUp, this);
    }

    protected onDestroy(): void {
        cc.systemEvent.off(cc.SystemEvent.EventType.KEY_DOWN, this.onKeyDown, this);
        cc.systemEvent.off(cc.SystemEvent.EventType.KEY_UP, this.onKeyUp, this);
    }

    protected update(): void {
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
        this.updateColliderForForm();
        this.playCurrentAnimation();
    }

    public hurt(): void {
        if (this.isDead || this.isInvincible) {
            return;
        }

        if (this.form === PlayerForm.Big) {
            this.form = PlayerForm.Small;
            this.isInvincible = true;
            this.updateColliderForForm();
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
        this.isDead = false;
        this.isControlEnabled = true;
        this.isInvincible = true;
        this.updateColliderForForm();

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

    public isGrounded(): boolean {
        return this.groundContactCount > 0;
    }

    public getForm(): PlayerForm {
        return this.form;
    }

    public getMoveState(): PlayerMoveState {
        return this.state;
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
        if (!this.collider) {
            return;
        }

        if (this.form === PlayerForm.Big) {
            this.collider.size = cc.size(this.bigColliderWidth, this.bigColliderHeight);
            this.collider.offset = cc.v2(0, this.bigColliderOffsetY);
        } else {
            this.collider.size = cc.size(this.smallColliderWidth, this.smallColliderHeight);
            this.collider.offset = cc.v2(0, this.smallColliderOffsetY);
        }

        this.collider.apply();
    }
}
