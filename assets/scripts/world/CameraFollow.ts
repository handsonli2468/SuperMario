import GameManager from "../core/GameManager";

const { ccclass, property } = cc._decorator;

@ccclass
export default class CameraFollow extends cc.Component {
    @property(cc.Node)
    public target: cc.Node = null;

    @property
    public mapWidth: number = 4200;

    @property
    public leftLimit: number = 0;

    @property
    public smoothTime: number = 0.12;

    @property
    public lockY: boolean = true;

    private initialY: number = 0;

    protected start(): void {
        this.initialY = this.node.y;

        if (GameManager.instance) {
            this.mapWidth = GameManager.instance.getCurrentLevel().mapWidth;
        }
    }

    protected lateUpdate(dt: number): void {
        if (!this.target) {
            return;
        }

        var targetWorldPosition = this.target.convertToWorldSpaceAR(cc.Vec2.ZERO);
        var targetPosition = this.node.parent
            ? this.node.parent.convertToNodeSpaceAR(targetWorldPosition)
            : cc.v2(targetWorldPosition.x, targetWorldPosition.y);
        var halfViewWidth = cc.winSize.width * 0.5;
        var minX = this.leftLimit + halfViewWidth;
        var maxX = Math.max(minX, this.mapWidth - halfViewWidth);
        var desiredX = cc.misc.clampf(targetPosition.x, minX, maxX);
        var desiredY = this.lockY ? this.initialY : targetPosition.y;
        var ratio = this.smoothTime <= 0 ? 1 : cc.misc.clampf(dt / this.smoothTime, 0, 1);

        this.node.x = cc.misc.lerp(this.node.x, desiredX, ratio);
        this.node.y = cc.misc.lerp(this.node.y, desiredY, ratio);
    }
}
