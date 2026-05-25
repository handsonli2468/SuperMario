import GameConfig from "../core/GameConfig";
import PlayerController from "../player/PlayerController";

const { ccclass, property } = cc._decorator;

@ccclass
export default class LevelBounds extends cc.Component {
    @property
    public deathY: number = GameConfig.DEATH_Y;

    @property
    public mapWidth: number = 4200;

    @property
    public leftLimit: number = 0;

    @property(PlayerController)
    public player: PlayerController = null;

    protected update(): void {
        if (!this.player) {
            return;
        }

        if (this.player.node.y < this.deathY) {
            this.player.dieAndRespawn();
        }

        this.player.clampLeftBoundary(this.leftLimit);
    }
}
