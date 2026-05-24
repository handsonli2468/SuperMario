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

    protected update(): void {
        if (this.isDead || !this.rigidBody) {
            return;
        }

        if (this.pendingNudge !== 0) {
            this.node.x += this.pendingNudge;
            this.pendingNudge = 0;
        }

        this.rigidBody.linearVelocity = cc.v2(this.direction * this.moveSpeed, this.rigidBody.linearVelocity.y);
        this.node.scaleX = this.direction < 0 ? -Math.abs(this.node.scaleX || 1) : Math.abs(this.node.scaleX || 1);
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
        if (this.shouldBeStompedBy(player)) {
            this.kill(player);
            return;
        }

        player.hurt();
    }

    protected shouldBeStompedBy(player: PlayerController): boolean {
        if (!player || !player.isFalling()) {
            return false;
        }

        var playerWorldPosition = player.node.convertToWorldSpaceAR(cc.Vec2.ZERO);
        var enemyWorldPosition = this.node.convertToWorldSpaceAR(cc.Vec2.ZERO);
        return playerWorldPosition.y > enemyWorldPosition.y + this.stompMinHeight;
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

    private turnAround(): void {
        var now = cc.director.getTotalTime() / 1000;
        if (now - this.lastTurnTime < this.turnCooldown) {
            return;
        }

        this.lastTurnTime = now;
        this.setDirection(-this.direction);
        this.pendingNudge = this.direction * this.turnNudgeDistance;
    }
}
