import GameConfig, { GameState } from "../core/GameConfig";
import GameManager from "../core/GameManager";
import PlayerController from "../player/PlayerController";

const { ccclass, property } = cc._decorator;

@ccclass
export default class GoalFlag extends cc.Component {
    @property(PlayerController)
    public player: PlayerController = null;

    @property
    public triggerOffsetX: number = 0;

    @property
    public clearDelaySeconds: number = 0.5;

    @property
    public triggerOnce: boolean = true;

    @property
    public stopPlayerOnClear: boolean = true;

    private hasTriggered: boolean = false;
    private pendingPlayer: PlayerController = null;

    protected update(): void {
        if (this.hasTriggered && this.triggerOnce) {
            return;
        }

        if (GameManager.instance && GameManager.instance.getState() !== GameState.Playing) {
            return;
        }

        var player = this.player || this.findPlayerInScene();
        if (!player) {
            return;
        }

        var triggerWorldX = this.node.convertToWorldSpaceAR(cc.v2(this.triggerOffsetX, 0)).x;
        if (player.getBodyWorldRightX() >= triggerWorldX) {
            this.startLevelClearCountdown(player);
        }
    }

    protected onBeginContact(contact: cc.PhysicsContact, selfCollider: cc.PhysicsCollider, otherCollider: cc.PhysicsCollider): void {
        if (this.hasTriggered && this.triggerOnce) {
            return;
        }

        if (!otherCollider || !otherCollider.node || otherCollider.node.group !== GameConfig.GROUP_PLAYER) {
            return;
        }

        var player = otherCollider.getComponent(PlayerController);
        if (!player) {
            player = this.findPlayerInParents(otherCollider.node);
        }

        if (!player) {
            return;
        }

        if (GameManager.instance && GameManager.instance.getState() !== GameState.Playing) {
            return;
        }

        this.startLevelClearCountdown(player);
    }

    private startLevelClearCountdown(player: PlayerController): void {
        if (this.hasTriggered && this.triggerOnce) {
            return;
        }

        if (GameManager.instance && GameManager.instance.getState() !== GameState.Playing) {
            return;
        }

        this.hasTriggered = true;
        this.pendingPlayer = player;

        if (this.clearDelaySeconds <= 0) {
            this.triggerLevelClear();
            return;
        }

        this.scheduleOnce(() => {
            this.triggerLevelClear();
        }, this.clearDelaySeconds);
    }

    private triggerLevelClear(): void {
        if (GameManager.instance && GameManager.instance.getState() !== GameState.Playing) {
            return;
        }

        var player = this.pendingPlayer || this.player || this.findPlayerInScene();

        if (this.stopPlayerOnClear && player && cc.isValid(player.node)) {
            player.setControlEnabled(false);
            player.stopMovement();
        }

        if (GameManager.instance) {
            GameManager.instance.levelClear();
        }
    }

    private findPlayerInScene(): PlayerController {
        var playerNode = cc.find("World/Player");
        if (!playerNode) {
            return null;
        }

        this.player = playerNode.getComponent(PlayerController);
        return this.player;
    }

    private findPlayerInParents(node: cc.Node): PlayerController {
        var current = node ? node.parent : null;
        while (current) {
            var player = current.getComponent(PlayerController);
            if (player) {
                return player;
            }

            current = current.parent;
        }

        return null;
    }
}
