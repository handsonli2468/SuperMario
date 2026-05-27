import AudioManager from "../audio/AudioManager";
import GameConfig from "../core/GameConfig";
import GameManager from "../core/GameManager";
import CoinPopup from "../effects/CoinPopup";
import FloatingScorePopup from "../effects/FloatingScorePopup";
import SpriteFrameAnimator from "../effects/SpriteFrameAnimator";
import PowerUpMushroom from "../items/PowerUpMushroom";
import PlayerController from "../player/PlayerController";

const { ccclass, property } = cc._decorator;

@ccclass
export default class QuestionBlock extends cc.Component {
    @property(cc.Prefab)
    public spawnPrefab: cc.Prefab = null;

    @property(cc.Prefab)
    public coinPrefab: cc.Prefab = null;

    @property(cc.Prefab)
    public mushroomPrefab: cc.Prefab = null;

    @property(cc.Prefab)
    public scorePopupPrefab: cc.Prefab = null;

    @property(cc.Node)
    public spawnParent: cc.Node = null;

    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.SpriteFrame)
    public usedSpriteFrame: cc.SpriteFrame = null;

    @property
    public coinChance: number = 0.8;

    @property
    public coinScore: number = GameConfig.SCORE_COLLECT_COIN;

    @property
    public coinSpawnOffsetY: number = 34;

    @property
    public mushroomSpawnOffsetY: number = 34;

    @property
    public scorePopupOffsetY: number = 44;

    @property
    public coinScorePopupScale: number = 1;

    @property
    public mushroomScorePopupScale: number = 1;

    @property
    public bumpDistance: number = 8;

    @property
    public bumpDuration: number = 0.08;

    @property([cc.SpriteFrame])
    public questionIdleFrames: cc.SpriteFrame[] = [];

    @property
    public questionIdleFrameRate: number = 4;

    @property([cc.SpriteFrame])
    public coinFrames: cc.SpriteFrame[] = [];

    @property
    public coinFrameRate: number = 12;

    @property
    public coinScale: number = 3;

    @property
    public coinRiseHeight: number = 48;

    @property
    public coinRiseDuration: number = 0.22;

    @property
    public coinFallDistance: number = 12;

    @property
    public coinFallDuration: number = 0.12;

    @property(cc.SpriteFrame)
    public score100Frame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public score1000Frame: cc.SpriteFrame = null;

    private isUsed: boolean = false;
    private initialPosition: cc.Vec2 = cc.v2(0, 0);
    private idleAnimator: SpriteFrameAnimator = null;

    protected onLoad(): void {
        this.initialPosition = this.node.position;

        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }

        this.setupIdleAnimation();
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
        this.stopIdleAnimation();
        this.playBumpAnimation();
        this.spawnReward();

        if (this.sprite && this.usedSpriteFrame) {
            this.sprite.spriteFrame = this.usedSpriteFrame;
        }
    }

    private spawnReward(): void {
        if (Math.random() < this.coinChance || (!this.mushroomPrefab && !this.spawnPrefab)) {
            this.spawnCoinReward();
            return;
        }

        this.spawnMushroomReward();
    }

    private spawnCoinReward(): void {
        var parent = this.spawnParent || this.node.parent;
        var worldPosition = this.node.convertToWorldSpaceAR(cc.v2(0, this.coinSpawnOffsetY));
        var localPosition = parent.convertToNodeSpaceAR(worldPosition);

        var coin = this.createCoinNode();
        parent.addChild(coin);
        coin.position = localPosition;

        if (GameManager.instance) {
            GameManager.instance.addScore(this.coinScore);
        }

        if (AudioManager.instance) {
            AudioManager.instance.playCoin();
        }

        this.spawnScorePopup(this.coinScore);
    }

    private spawnMushroomReward(): void {
        var prefab = this.mushroomPrefab || this.spawnPrefab;
        if (!prefab) {
            cc.warn("[QuestionBlock] Missing mushroom prefab.");
            return;
        }

        var parent = this.spawnParent || this.node.parent;
        var item = cc.instantiate(prefab);
        parent.addChild(item);

        var worldPosition = this.node.convertToWorldSpaceAR(cc.v2(0, this.mushroomSpawnOffsetY));
        item.position = parent.convertToNodeSpaceAR(worldPosition);

        var mushroom = item.getComponent(PowerUpMushroom);
        if (mushroom) {
            mushroom.setScorePopupConfig(this.scorePopupPrefab, this.score1000Frame, this.scorePopupOffsetY, this.mushroomScorePopupScale);
        }

        if (AudioManager.instance) {
            AudioManager.instance.playPowerUpAppear();
        }
    }

    private createCoinNode(): cc.Node {
        if (this.coinPrefab) {
            var prefabCoin = cc.instantiate(this.coinPrefab);
            this.configureCoinPopup(prefabCoin);
            return prefabCoin;
        }

        var coin = new cc.Node("CoinPopup");
        coin.width = 16;
        coin.height = 16;
        coin.scale = this.coinScale;

        var sprite = coin.addComponent(cc.Sprite);
        if (this.coinFrames.length > 0) {
            sprite.spriteFrame = this.coinFrames[0];
        }

        var animator = coin.addComponent(SpriteFrameAnimator);
        animator.sprite = sprite;
        animator.setFrames(this.coinFrames, this.coinFrameRate, true);

        var popup = coin.addComponent(CoinPopup);
        popup.animator = animator;
        this.configureCoinPopup(coin);

        return coin;
    }

    private configureCoinPopup(coin: cc.Node): void {
        coin.scale = this.coinScale;

        var popup = coin.getComponent(CoinPopup);
        if (popup) {
            popup.riseHeight = this.coinRiseHeight;
            popup.riseDuration = this.coinRiseDuration;
            popup.fallDistance = this.coinFallDistance;
            popup.fallDuration = this.coinFallDuration;
        }
    }

    private spawnScorePopup(score: number): void {
        if (!this.scorePopupPrefab && !this.score100Frame && !this.score1000Frame) {
            return;
        }

        var parent = this.spawnParent || this.node.parent;
        var popup = this.createScorePopupNode(score);
        popup.scale = score >= GameConfig.SCORE_POWER_UP ? this.mushroomScorePopupScale : this.coinScorePopupScale;
        parent.addChild(popup);

        var worldPosition = this.node.convertToWorldSpaceAR(cc.v2(0, this.scorePopupOffsetY));
        popup.position = parent.convertToNodeSpaceAR(worldPosition);
    }

    private createScorePopupNode(score: number): cc.Node {
        var popup = this.scorePopupPrefab ? cc.instantiate(this.scorePopupPrefab) : new cc.Node("ScorePopup");
        var sprite = popup.getComponent(cc.Sprite) || popup.addComponent(cc.Sprite);
        var floatingScore = popup.getComponent(FloatingScorePopup) || popup.addComponent(FloatingScorePopup);

        floatingScore.sprite = sprite;
        floatingScore.score100Frame = floatingScore.score100Frame || this.score100Frame;
        floatingScore.score1000Frame = floatingScore.score1000Frame || this.score1000Frame;
        floatingScore.showScore(score);

        return popup;
    }

    private playBumpAnimation(): void {
        this.node.stopAllActions();
        var up = cc.moveTo(this.bumpDuration, this.initialPosition.x, this.initialPosition.y + this.bumpDistance);
        var down = cc.moveTo(this.bumpDuration, this.initialPosition.x, this.initialPosition.y);
        this.node.runAction(cc.sequence(up, down));
    }

    private setupIdleAnimation(): void {
        if (!this.sprite || this.questionIdleFrames.length === 0) {
            return;
        }

        this.idleAnimator = this.getComponent(SpriteFrameAnimator) || this.node.addComponent(SpriteFrameAnimator);
        this.idleAnimator.sprite = this.sprite;
        this.idleAnimator.setFrames(this.questionIdleFrames, this.questionIdleFrameRate, true);
        this.idleAnimator.play(true);
    }

    private stopIdleAnimation(): void {
        if (this.idleAnimator) {
            this.idleAnimator.stop();
        }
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
