import AudioManager from "../audio/AudioManager";
import EventBus, { GameEvent } from "../core/EventBus";
import GameConfig from "../core/GameConfig";
import GameManager from "../core/GameManager";
import PlayerController from "../player/PlayerController";
import EnemyBase from "./EnemyBase";

const { ccclass, property } = cc._decorator;

enum KoopaState {
    Walking = 0,
    ShellIdle = 1,
    ShellMoving = 2,
    Dead = 3,
}

@ccclass
export default class Koopa extends EnemyBase {
    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.Node)
    public visualNode: cc.Node = null;

    @property(cc.SpriteFrame)
    public shellFrame: cc.SpriteFrame = null;

    @property([cc.SpriteFrame])
    public shellMovingFrames: cc.SpriteFrame[] = [];

    @property
    public shellMoveSpeed: number = 420;

    @property
    public shellLifetime: number = 3;

    @property
    public shellScoreValue: number = GameConfig.SCORE_STOMP_ENEMY;

    @property
    public shellColliderWidth: number = 34;

    @property
    public shellColliderHeight: number = 26;

    @property
    public shellColliderOffsetY: number = -10;

    @property
    public shellPushMinHorizontalDistance: number = 4;

    @property
    public shellKickGraceTime: number = 0.25;

    @property
    public walkingStompTolerance: number = 18;

    @property
    public walkingStompHorizontalTolerance: number = 26;

    @property
    public walkingStompMaxFeetAboveHead: number = 42;

    private state: KoopaState = KoopaState.Walking;
    private walkingColliderSize: cc.Size = null;
    private walkingColliderOffset: cc.Vec2 = null;
    private shellFrameIndex: number = 0;
    private shellFrameTimer: number = 0;
    private shellDestroyCallback: Function = null;
    private lastShellKickTime: number = -999;

    protected onLoad(): void {
        super.onLoad();
        this.sprite = this.sprite || this.getComponentInChildren(cc.Sprite);
        this.visualNode = this.visualNode || (this.sprite ? this.sprite.node : this.node);

        if (this.collider) {
            this.walkingColliderSize = cc.size(this.collider.size.width, this.collider.size.height);
            this.walkingColliderOffset = cc.v2(this.collider.offset.x, this.collider.offset.y);
        }

        this.shellDestroyCallback = () => {
            this.destroyCompletely(false);
        };
    }

    protected update(dt: number): void {
        if (this.isDead || !this.rigidBody) {
            return;
        }

        if (this.isMovementPaused) {
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
            return;
        }

        if (this.state === KoopaState.Walking) {
            super.update(dt);
            return;
        }

        if (this.state === KoopaState.ShellIdle) {
            this.rigidBody.linearVelocity = cc.v2(0, this.rigidBody.linearVelocity.y);
            return;
        }

        if (this.state === KoopaState.ShellMoving) {
            this.rigidBody.linearVelocity = cc.v2(this.direction * this.shellMoveSpeed, this.rigidBody.linearVelocity.y);
            this.updateShellAnimation(dt);
            this.killOverlappingEnemies();
        }
    }

    public kill(player?: PlayerController): void {
        if (this.state === KoopaState.Walking) {
            this.enterShellIdle(player);
            return;
        }

        if (this.state === KoopaState.ShellMoving) {
            this.enterShellIdle(player);
            return;
        }

        if (player) {
            player.bounceFromEnemy(this.stompBounceSpeed);
        }
    }

    public killByShell(): void {
        this.destroyCompletely(true);
    }

    protected handlePlayerContact(player: PlayerController): void {
        if (!player.canInteractWithEnemies()) {
            return;
        }

        if (this.state === KoopaState.Walking) {
            super.handlePlayerContact(player);
            return;
        }

        if (this.shouldBeStompedBy(player)) {
            this.kill(player);
            return;
        }

        if (this.state === KoopaState.ShellIdle) {
            this.kickShellFromPlayer(player);
            return;
        }

        if (this.state === KoopaState.ShellMoving && this.isInKickGraceTime()) {
            return;
        }

        player.hurt();
    }

    protected getStompTolerance(): number {
        if (this.state === KoopaState.Walking) {
            return Math.max(this.stompTolerance, this.walkingStompTolerance);
        }

        return super.getStompTolerance();
    }

    protected getStompHorizontalTolerance(): number {
        if (this.state === KoopaState.Walking) {
            return Math.max(this.stompHorizontalTolerance, this.walkingStompHorizontalTolerance);
        }

        return super.getStompHorizontalTolerance();
    }

    protected getStompMaxFeetAboveHead(): number {
        if (this.state === KoopaState.Walking) {
            return Math.max(this.stompMaxFeetAboveHead, this.walkingStompMaxFeetAboveHead);
        }

        return super.getStompMaxFeetAboveHead();
    }

    protected onBeginContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isDead || !otherCollider || !otherCollider.node) {
            return;
        }

        if (this.state === KoopaState.ShellMoving) {
            var enemy = otherCollider.getComponent(EnemyBase);
            if (enemy && enemy !== this) {
                enemy.killByShell();
                return;
            }

            if (this.isSolidCollider(otherCollider)) {
                this.setDirection(-this.direction);
                return;
            }
        }

        super.onBeginContact(contact, selfCollider, otherCollider);
    }

    private enterShellIdle(player?: PlayerController): void {
        this.state = KoopaState.ShellIdle;
        this.unscheduleShellDestroy();

        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
        }

        this.applyShellCollider();
        this.setShellSpriteFrame();

        if (this.animator) {
            this.animator.enabled = false;
        }

        if (player) {
            player.bounceFromEnemy(this.stompBounceSpeed);
        }

        if (GameManager.instance) {
            GameManager.instance.addScore(this.shellScoreValue);
        }

        if (AudioManager.instance) {
            AudioManager.instance.playStomp();
        }
    }

    private kickShellFromPlayer(player: PlayerController): void {
        var playerWorldX = player.node.convertToWorldSpaceAR(cc.Vec2.ZERO).x;
        var shellWorldX = this.node.convertToWorldSpaceAR(cc.Vec2.ZERO).x;
        var distance = shellWorldX - playerWorldX;

        if (Math.abs(distance) < this.shellPushMinHorizontalDistance) {
            distance = player.node.scaleX >= 0 ? 1 : -1;
        }

        this.startShellMoving(distance >= 0 ? 1 : -1);
    }

    private startShellMoving(direction: number): void {
        this.state = KoopaState.ShellMoving;
        this.setDirection(direction);
        this.shellFrameIndex = 0;
        this.shellFrameTimer = 0;
        this.lastShellKickTime = cc.director.getTotalTime() / 1000;
        this.unscheduleShellDestroy();
        this.scheduleOnce(this.shellDestroyCallback, this.shellLifetime);

        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.v2(this.direction * this.shellMoveSpeed, this.rigidBody.linearVelocity.y);
        }
    }

    private destroyCompletely(addScore: boolean = true): void {
        if (this.isDead) {
            return;
        }

        this.state = KoopaState.Dead;
        this.isDead = true;

        if (this.rigidBody) {
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
            this.rigidBody.enabledContactListener = false;
        }

        if (this.collider) {
            this.collider.enabled = false;
        }

        if (addScore && GameManager.instance) {
            GameManager.instance.addScore(this.scoreValue);
        }

        EventBus.emit(GameEvent.EnemyKilled, this);
        this.node.destroy();
    }

    private unscheduleShellDestroy(): void {
        if (this.shellDestroyCallback) {
            this.unschedule(this.shellDestroyCallback);
        }
    }

    private applyShellCollider(): void {
        if (!this.collider) {
            return;
        }

        this.collider.size = cc.size(this.shellColliderWidth, this.shellColliderHeight);
        this.collider.offset = cc.v2(this.walkingColliderOffset ? this.walkingColliderOffset.x : 0, this.shellColliderOffsetY);
        this.collider.apply();
    }

    private setShellSpriteFrame(): void {
        if (this.sprite && this.shellFrame) {
            this.sprite.spriteFrame = this.shellFrame;
        }

        if (this.visualNode) {
            this.visualNode.y = this.shellColliderOffsetY;
        }
    }

    private updateShellAnimation(dt: number): void {
        if (!this.sprite || this.shellMovingFrames.length === 0) {
            return;
        }

        this.shellFrameTimer += dt;
        var frameDuration = 1 / 12;

        while (this.shellFrameTimer >= frameDuration) {
            this.shellFrameTimer -= frameDuration;
            this.shellFrameIndex = (this.shellFrameIndex + 1) % this.shellMovingFrames.length;
            this.sprite.spriteFrame = this.shellMovingFrames[this.shellFrameIndex];
        }
    }

    private killOverlappingEnemies(): void {
        var scene = cc.director.getScene();
        if (!scene) {
            return;
        }

        var shellRect = this.getShellWorldRect();
        var enemies = scene.getComponentsInChildren(EnemyBase);
        for (var i = 0; i < enemies.length; i++) {
            var enemy = enemies[i];
            if (!enemy || enemy === this || !enemy.node || !enemy.node.isValid) {
                continue;
            }

            if (enemy.node.group !== GameConfig.GROUP_ENEMY) {
                continue;
            }

            if (this.rectIntersects(shellRect, enemy.node.getBoundingBoxToWorld())) {
                enemy.killByShell();
            }
        }
    }

    private getShellWorldRect(): cc.Rect {
        if (!this.collider) {
            return this.node.getBoundingBoxToWorld();
        }

        var leftBottom = this.node.convertToWorldSpaceAR(cc.v2(
            this.collider.offset.x - this.collider.size.width * 0.5,
            this.collider.offset.y - this.collider.size.height * 0.5
        ));
        var rightTop = this.node.convertToWorldSpaceAR(cc.v2(
            this.collider.offset.x + this.collider.size.width * 0.5,
            this.collider.offset.y + this.collider.size.height * 0.5
        ));

        return cc.rect(
            Math.min(leftBottom.x, rightTop.x),
            Math.min(leftBottom.y, rightTop.y),
            Math.abs(rightTop.x - leftBottom.x),
            Math.abs(rightTop.y - leftBottom.y)
        );
    }

    private rectIntersects(a: cc.Rect, b: cc.Rect): boolean {
        return a.x + a.width >= b.x
            && a.x <= b.x + b.width
            && a.y + a.height >= b.y
            && a.y <= b.y + b.height;
    }

    private isInKickGraceTime(): boolean {
        return cc.director.getTotalTime() / 1000 - this.lastShellKickTime <= this.shellKickGraceTime;
    }
}
