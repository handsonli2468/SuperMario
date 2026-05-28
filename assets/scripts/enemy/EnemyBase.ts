import AudioManager from "../audio/AudioManager";
import EventBus, { GameEvent } from "../core/EventBus";
import GameConfig from "../core/GameConfig";
import GameManager from "../core/GameManager";
import PlayerController from "../player/PlayerController";
import EnemyAnimator from "./EnemyAnimator";

const { ccclass, property } = cc._decorator;

@ccclass
export default class EnemyBase extends cc.Component {
    @property
    public moveSpeed: number = GameConfig.ENEMY_MOVE_SPEED;

    @property
    public initialDirection: number = -1;

    @property
    public scoreValue: number = GameConfig.SCORE_STOMP_ENEMY;

    @property
    public removeDelay: number = 0.35;

    @property
    public stompBounceSpeed: number = 420;

    @property
    public stompMinHeight: number = 8;

    @property
    public stompTolerance: number = 14;

    @property
    public stompHorizontalTolerance: number = 12;

    @property
    public stompMaxFeetAboveHead: number = 36;

    @property
    public turnOnBlockSide: boolean = true;

    @property
    public turnCooldown: number = 0.12;

    @property
    public turnNudgeDistance: number = 2;

    @property
    public colliderFriction: number = 0;

    @property(EnemyAnimator)
    public animator: EnemyAnimator = null;

    protected rigidBody: cc.RigidBody = null;
    protected collider: cc.PhysicsBoxCollider = null;
    protected direction: number = -1;
    protected isDead: boolean = false;
    protected isMovementPaused: boolean = false;
    private lastTurnTime: number = -999;
    private pendingNudge: number = 0;

    protected onLoad(): void {
        this.rigidBody = this.getComponent(cc.RigidBody);
        this.collider = this.getComponent(cc.PhysicsBoxCollider);
        this.animator = this.animator || this.getComponent(EnemyAnimator);
        this.direction = this.initialDirection < 0 ? -1 : 1;

        if (this.collider) {
            this.collider.friction = this.colliderFriction;
            this.collider.apply();
        }
    }

    protected onEnable(): void {
        EventBus.on(GameEvent.PlayerPowerUpStarted, this.onPlayerPowerUpStarted, this);
        EventBus.on(GameEvent.PlayerPowerUpFinished, this.onPlayerPowerUpFinished, this);
    }

    protected onDisable(): void {
        EventBus.off(GameEvent.PlayerPowerUpStarted, this.onPlayerPowerUpStarted, this);
        EventBus.off(GameEvent.PlayerPowerUpFinished, this.onPlayerPowerUpFinished, this);
    }

    protected update(): void {
        if (this.isDead || !this.rigidBody) {
            return;
        }

        if (this.isMovementPaused) {
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
            return;
        }

        if (this.pendingNudge !== 0) {
            this.node.x += this.pendingNudge;
            this.pendingNudge = 0;
        }

        this.rigidBody.linearVelocity = cc.v2(this.direction * this.moveSpeed, this.rigidBody.linearVelocity.y);

        if (this.animator) {
            this.animator.setFacingDirection(this.direction);
        }
    }

    public setDirection(direction: number): void {
        this.direction = direction < 0 ? -1 : 1;
    }

    public kill(player?: PlayerController): void {
        if (this.isDead) {
            return;
        }

        this.isDead = true;

        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
            this.rigidBody.enabledContactListener = false;
        }

        if (this.collider) {
            this.collider.enabled = false;
        }

        if (this.animator) {
            this.animator.playDead();
        }

        if (player) {
            player.bounceFromEnemy(this.stompBounceSpeed);
        }

        if (GameManager.instance) {
            GameManager.instance.addScore(this.scoreValue);
        }

        if (AudioManager.instance) {
            AudioManager.instance.playStomp();
        }

        EventBus.emit(GameEvent.EnemyKilled, this);

        this.scheduleOnce(() => {
            if (cc.isValid(this.node)) {
                this.node.destroy();
            }
        }, this.removeDelay);
    }

    public killByShell(): void {
        if (this.isDead) {
            return;
        }

        this.isDead = true;

        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
            this.rigidBody.enabledContactListener = false;
        }

        if (this.collider) {
            this.collider.enabled = false;
        }

        if (this.animator) {
            this.animator.playDead();
        }

        if (GameManager.instance) {
            GameManager.instance.addScore(this.scoreValue);
        }

        if (AudioManager.instance) {
            AudioManager.instance.playStomp();
        }

        EventBus.emit(GameEvent.EnemyKilled, this);

        this.scheduleOnce(() => {
            if (cc.isValid(this.node)) {
                this.node.destroy();
            }
        }, this.removeDelay);
    }

    protected onBeginContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isDead || !otherCollider || !otherCollider.node) {
            return;
        }

        var player = otherCollider.getComponent(PlayerController);
        if (player) {
            this.handlePlayerContact(player);
            return;
        }

        if (this.turnOnBlockSide && this.isSolidCollider(otherCollider)) {
            var worldManifold = contact.getWorldManifold();
            if (Math.abs(worldManifold.normal.x) > 0.35 || this.isSolidInFront(otherCollider)) {
                this.turnAround();
            }
        }
    }

    protected onPreSolve(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (otherCollider && otherCollider.node && this.isSolidCollider(otherCollider)) {
            contact.setFriction(0);
        }
    }

    protected handlePlayerContact(player: PlayerController): void {
        if (!player.canInteractWithEnemies()) {
            return;
        }

        if (this.shouldBeStompedBy(player)) {
            this.kill(player);
            return;
        }

        player.hurt();
    }

    protected shouldBeStompedBy(player: PlayerController): boolean {
        if (!player || !player.canStompEnemies() || !player.isFalling()) {
            return false;
        }

        if (!this.isPlayerCenteredOverStompZone(player)) {
            return false;
        }

        var feetY = player.getFeetWorldY();
        var headY = this.getHeadWorldY();

        return feetY >= headY - this.getStompTolerance()
            && feetY <= headY + this.getStompMaxFeetAboveHead();
    }

    public getHeadWorldY(): number {
        if (!this.collider) {
            return this.node.convertToWorldSpaceAR(cc.Vec2.ZERO).y + this.stompMinHeight;
        }

        var localTop = cc.v2(this.collider.offset.x, this.collider.offset.y + this.collider.size.height * 0.5);
        return this.node.convertToWorldSpaceAR(localTop).y;
    }

    protected isSolidCollider(collider: cc.PhysicsCollider): boolean {
        return collider.node.group === GameConfig.GROUP_GROUND || collider.node.group === GameConfig.GROUP_BLOCK;
    }

    private isSolidInFront(collider: cc.PhysicsCollider): boolean {
        var enemyWorldPosition = this.node.convertToWorldSpaceAR(cc.Vec2.ZERO);
        var solidWorldPosition = collider.node.convertToWorldSpaceAR(cc.Vec2.ZERO);
        var solidIsOnMovingSide = this.direction > 0
            ? solidWorldPosition.x > enemyWorldPosition.x
            : solidWorldPosition.x < enemyWorldPosition.x;
        var verticalDistance = Math.abs(solidWorldPosition.y - enemyWorldPosition.y);

        return solidIsOnMovingSide && verticalDistance < 48;
    }

    private isHorizontallyOverlappingPlayer(player: PlayerController): boolean {
        if (!this.collider) {
            return true;
        }

        var enemyLeft = this.node.convertToWorldSpaceAR(cc.v2(this.collider.offset.x - this.collider.size.width * 0.5, this.collider.offset.y)).x;
        var enemyRight = this.node.convertToWorldSpaceAR(cc.v2(this.collider.offset.x + this.collider.size.width * 0.5, this.collider.offset.y)).x;
        var playerLeft = player.getBodyWorldLeftX();
        var playerRight = player.getBodyWorldRightX();

        return playerRight >= enemyLeft - this.getStompHorizontalTolerance()
            && playerLeft <= enemyRight + this.getStompHorizontalTolerance();
    }

    private isPlayerCenteredOverStompZone(player: PlayerController): boolean {
        if (!this.collider) {
            return true;
        }

        var enemyLeft = this.node.convertToWorldSpaceAR(cc.v2(this.collider.offset.x - this.collider.size.width * 0.5, this.collider.offset.y)).x;
        var enemyRight = this.node.convertToWorldSpaceAR(cc.v2(this.collider.offset.x + this.collider.size.width * 0.5, this.collider.offset.y)).x;
        var playerCenterX = player.getBodyWorldCenterX();

        if (playerCenterX >= enemyLeft - this.getStompHorizontalTolerance()
            && playerCenterX <= enemyRight + this.getStompHorizontalTolerance()) {
            return true;
        }

        return this.isHorizontallyOverlappingPlayer(player)
            && player.getFeetWorldY() >= this.getHeadWorldY() - this.getStompTolerance() * 0.5;
    }

    protected getStompTolerance(): number {
        return this.stompTolerance;
    }

    protected getStompHorizontalTolerance(): number {
        return this.stompHorizontalTolerance;
    }

    protected getStompMaxFeetAboveHead(): number {
        return this.stompMaxFeetAboveHead;
    }

    private turnAround(): void {
        var now = cc.director.getTotalTime() / 1000;
        if (now - this.lastTurnTime < this.turnCooldown) {
            return;
        }

        this.lastTurnTime = now;
        this.setDirection(-this.direction);
        this.pendingNudge = this.direction * this.turnNudgeDistance;
    }

    private onPlayerPowerUpStarted(): void {
        this.isMovementPaused = true;

        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
        }
    }

    private onPlayerPowerUpFinished(): void {
        this.isMovementPaused = false;
    }
}
