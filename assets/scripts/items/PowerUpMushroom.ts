import AudioManager from "../audio/AudioManager";
import GameConfig from "../core/GameConfig";
import GameManager from "../core/GameManager";
import PlayerController from "../player/PlayerController";

const { ccclass, property } = cc._decorator;

@ccclass
export default class PowerUpMushroom extends cc.Component {
    @property
    public moveSpeed: number = GameConfig.MUSHROOM_MOVE_SPEED;

    @property
    public emergeHeight: number = 32;

    @property
    public emergeDuration: number = 0.35;

    @property
    public initialDirection: number = 1;

    @property
    public collectScore: number = GameConfig.SCORE_POWER_UP;

    @property
    public deathY: number = GameConfig.DEATH_Y;

    private rigidBody: cc.RigidBody = null;
    private collider: cc.PhysicsBoxCollider = null;
    private direction: number = 1;
    private isCollected: boolean = false;
    private hasEmerged: boolean = false;

    protected onLoad(): void {
        this.rigidBody = this.getComponent(cc.RigidBody);
        this.collider = this.getComponent(cc.PhysicsBoxCollider);
        this.direction = this.initialDirection < 0 ? -1 : 1;

        if (this.collider) {
            this.collider.enabled = false;
        }

        if (this.rigidBody) {
            this.rigidBody.gravityScale = 0;
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
        }
    }

    protected start(): void {
        this.emerge();
    }

    protected update(): void {
        if (this.isCollected || !this.hasEmerged || !this.rigidBody) {
            return;
        }

        this.rigidBody.linearVelocity = cc.v2(this.direction * this.moveSpeed, this.rigidBody.linearVelocity.y);

        if (this.node.y < this.deathY) {
            this.node.destroy();
        }
    }

    protected onBeginContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isCollected || !otherCollider || !otherCollider.node) {
            return;
        }

        var player = otherCollider.getComponent(PlayerController);
        if (player) {
            this.collect(player);
            return;
        }

        if (otherCollider.node.group === GameConfig.GROUP_GROUND || otherCollider.node.group === GameConfig.GROUP_BLOCK) {
            var worldManifold = contact.getWorldManifold();
            if (Math.abs(worldManifold.normal.x) > 0.5) {
                this.direction *= -1;
            }
        }
    }

    private emerge(): void {
        var startPosition = this.node.position;
        var targetPosition = cc.v2(startPosition.x, startPosition.y + this.emergeHeight);
        this.node.runAction(cc.sequence(
            cc.moveTo(this.emergeDuration, targetPosition),
            cc.callFunc(() => {
                this.hasEmerged = true;

                if (this.collider) {
                    this.collider.enabled = true;
                }

                if (this.rigidBody) {
                    this.rigidBody.gravityScale = 1;
                }
            })
        ));
    }

    private collect(player: PlayerController): void {
        if (this.isCollected) {
            return;
        }

        this.isCollected = true;

        if (this.collider) {
            this.collider.enabled = false;
        }

        if (this.rigidBody) {
            this.rigidBody.enabledContactListener = false;
            this.rigidBody.linearVelocity = cc.Vec2.ZERO;
        }

        if (GameManager.instance) {
            GameManager.instance.addScore(this.collectScore);
        }

        if (AudioManager.instance) {
            AudioManager.instance.playPowerUp();
        }

        this.scheduleOnce(() => {
            if (cc.isValid(player.node)) {
                player.powerUp();
            }

            if (cc.isValid(this.node)) {
                this.node.destroy();
            }
        }, 0);
    }
}
