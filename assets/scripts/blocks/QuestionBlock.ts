import AudioManager from "../audio/AudioManager";
import GameConfig from "../core/GameConfig";
import PlayerController from "../player/PlayerController";

const { ccclass, property } = cc._decorator;

@ccclass
export default class QuestionBlock extends cc.Component {
    @property(cc.Prefab)
    public spawnPrefab: cc.Prefab = null;

    @property(cc.Node)
    public spawnParent: cc.Node = null;

    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.SpriteFrame)
    public usedSpriteFrame: cc.SpriteFrame = null;

    @property
    public spawnOffsetY: number = 34;

    @property
    public bumpDistance: number = 8;

    @property
    public bumpDuration: number = 0.08;

    private isUsed: boolean = false;
    private initialPosition: cc.Vec2 = cc.v2(0, 0);

    protected onLoad(): void {
        this.initialPosition = this.node.position;

        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }
    }

    protected onBeginContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.isUsed) {
            return;
        }

        var player = otherCollider.getComponent(PlayerController);
        if (!player) {
            return;
        }

        if (this.wasHitFromBelow(contact, player)) {
            this.activate();
        }
    }

    public activate(): void {
        if (this.isUsed) {
            return;
        }

        this.isUsed = true;
        this.playBumpAnimation();
        this.spawnItem();

        if (this.sprite && this.usedSpriteFrame) {
            this.sprite.spriteFrame = this.usedSpriteFrame;
        }

        if (AudioManager.instance) {
            AudioManager.instance.playPowerUpAppear();
        }
    }

    private spawnItem(): void {
        if (!this.spawnPrefab) {
            cc.warn("[QuestionBlock] Missing spawn prefab.");
            return;
        }

        var parent = this.spawnParent || this.node.parent;
        var item = cc.instantiate(this.spawnPrefab);
        parent.addChild(item);

        var worldPosition = this.node.convertToWorldSpaceAR(cc.v2(0, this.spawnOffsetY));
        item.position = parent.convertToNodeSpaceAR(worldPosition);
    }

    private playBumpAnimation(): void {
        this.node.stopAllActions();
        var up = cc.moveTo(this.bumpDuration, this.initialPosition.x, this.initialPosition.y + this.bumpDistance);
        var down = cc.moveTo(this.bumpDuration, this.initialPosition.x, this.initialPosition.y);
        this.node.runAction(cc.sequence(up, down));
    }

    private wasHitFromBelow(contact: cc.PhysicsContact, player: PlayerController): boolean {
        var playerWorldPosition = player.node.convertToWorldSpaceAR(cc.Vec2.ZERO);
        var blockWorldPosition = this.node.convertToWorldSpaceAR(cc.Vec2.ZERO);

        if (player.isMovingUp() && playerWorldPosition.y < blockWorldPosition.y) {
            return true;
        }

        var worldManifold = contact.getWorldManifold();
        return Math.abs(worldManifold.normal.y) > 0.5 && playerWorldPosition.y < blockWorldPosition.y;
    }
}
