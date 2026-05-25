import SpriteFrameAnimator from "./SpriteFrameAnimator";

const { ccclass, property } = cc._decorator;

@ccclass
export default class CoinPopup extends cc.Component {
    @property
    public riseHeight: number = 48;

    @property
    public riseDuration: number = 0.22;

    @property
    public fallDistance: number = 12;

    @property
    public fallDuration: number = 0.12;

    @property(SpriteFrameAnimator)
    public animator: SpriteFrameAnimator = null;

    protected start(): void {
        this.play();
    }

    public play(): void {
        if (this.animator) {
            this.animator.play(true);
        }

        this.node.stopAllActions();

        var startPosition = this.node.position;
        var topPosition = cc.v2(startPosition.x, startPosition.y + this.riseHeight);
        var endPosition = cc.v2(topPosition.x, topPosition.y - this.fallDistance);

        this.node.runAction(cc.sequence(
            cc.moveTo(this.riseDuration, topPosition).easing(cc.easeOut(2)),
            cc.moveTo(this.fallDuration, endPosition).easing(cc.easeIn(2)),
            cc.callFunc(() => {
                if (cc.isValid(this.node)) {
                    this.node.destroy();
                }
            })
        ));
    }
}
