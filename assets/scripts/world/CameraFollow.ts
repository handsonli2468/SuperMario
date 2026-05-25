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

    @property
    public snapOnStart: boolean = true;

    private initialY: number = 0;

    protected start(): void {
        this.initialY = this.node.y;

        if (GameManager.instance) {
            this.mapWidth = GameManager.instance.getCurrentLevel().mapWidth;
        }

        if (this.snapOnStart) {
            this.applyFollowPosition(1);
        }
    }

    protected lateUpdate(dt: number): void {
        if (!this.target) {
            return;
        }

        var ratio = this.smoothTime <= 0 ? 1 : cc.misc.clampf(dt / this.smoothTime, 0, 1);
        this.applyFollowPosition(ratio);
    }

    private applyFollowPosition(ratio: number): void {
        var targetWorldPosition = this.target.convertToWorldSpaceAR(cc.Vec2.ZERO);
        var halfViewWidth = this.getHalfViewWidth();
        var minX = this.leftLimit + halfViewWidth;
        var maxX = Math.max(minX, this.mapWidth - halfViewWidth);
        var desiredWorldX = cc.misc.clampf(targetWorldPosition.x, minX, maxX);
        var desiredWorldY = this.lockY ? this.node.convertToWorldSpaceAR(cc.Vec2.ZERO).y : targetWorldPosition.y;
        var desiredLocal = this.node.parent
            ? this.node.parent.convertToNodeSpaceAR(cc.v2(desiredWorldX, desiredWorldY))
            : cc.v2(desiredWorldX, desiredWorldY);
        var desiredX = desiredLocal.x;
        var desiredY = this.lockY ? this.initialY : desiredLocal.y;

        this.node.x = cc.misc.lerp(this.node.x, desiredX, ratio);
        this.node.y = cc.misc.lerp(this.node.y, desiredY, ratio);
    }

    private getHalfViewWidth(): number {
        var camera = this.getComponent(cc.Camera);
        if (camera && camera.ortho && !camera.alignWithScreen) {
            return camera.orthoSize * cc.winSize.width / cc.winSize.height;
        }

        return cc.winSize.width * 0.5;
    }
}
