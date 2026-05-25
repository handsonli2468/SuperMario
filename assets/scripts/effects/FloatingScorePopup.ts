const { ccclass, property } = cc._decorator;

@ccclass
export default class FloatingScorePopup extends cc.Component {
    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.SpriteFrame)
    public score100Frame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public score1000Frame: cc.SpriteFrame = null;

    @property
    public riseDistance: number = 36;

    @property
    public duration: number = 0.55;

    protected onLoad(): void {
        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }
    }

    protected start(): void {
        this.play();
    }

    public showScore(score: number): void {
        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }

        if (this.sprite) {
            this.sprite.spriteFrame = score >= 1000 ? this.score1000Frame : this.score100Frame;
        }
    }

    public play(): void {
        this.node.stopAllActions();
        this.node.opacity = 255;

        var startPosition = this.node.position;
        var targetPosition = cc.v2(startPosition.x, startPosition.y + this.riseDistance);

        this.node.runAction(cc.sequence(
            cc.spawn(
                cc.moveTo(this.duration, targetPosition).easing(cc.easeOut(2)),
                cc.fadeOut(this.duration)
            ),
            cc.callFunc(() => {
                if (cc.isValid(this.node)) {
                    this.node.destroy();
                }
            })
        ));
    }
}
