const { ccclass, property } = cc._decorator;

@ccclass
export default class EnemyAnimator extends cc.Component {
    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.SpriteFrame)
    public idleFrame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public deadFrame: cc.SpriteFrame = null;

    @property(cc.Animation)
    public animation: cc.Animation = null;

    @property
    public walkAnimationName: string = "goomba_walk";

    private isWalking: boolean = false;

    protected onLoad(): void {
        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }

        if (!this.animation) {
            this.animation = this.getComponent(cc.Animation);
        }

        this.playWalk();
    }

    public playWalk(): void {
        if (this.isWalking) {
            return;
        }

        this.isWalking = true;

        if (this.animation && this.walkAnimationName) {
            this.animation.play(this.walkAnimationName);
            return;
        }

        if (this.sprite && this.idleFrame) {
            this.sprite.spriteFrame = this.idleFrame;
        }
    }

    public playDead(): void {
        this.isWalking = false;

        if (this.animation && this.walkAnimationName) {
            this.animation.stop(this.walkAnimationName);
        }

        if (this.sprite && this.deadFrame) {
            this.sprite.spriteFrame = this.deadFrame;
        }
    }
}
