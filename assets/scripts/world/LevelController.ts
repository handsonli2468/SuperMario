import GameManager from "../core/GameManager";
import GameConfig, { GameState } from "../core/GameConfig";

const { ccclass, property } = cc._decorator;

@ccclass
export default class LevelController extends cc.Component {
    @property
    public allowDirectPreview: boolean = true;

    protected start(): void {
        GameConfig.applyRuntimeTiming();

        if (!GameManager.instance) {
            cc.warn("[LevelController] Missing GameManager. Add GameManager to a persistent GameServices node in StartMenu.");
            return;
        }

        if (this.allowDirectPreview && GameManager.instance.getState() !== GameState.Playing) {
            GameManager.instance.beginPlaying();
        }
    }

    public onLevelClearClickedForDebug(): void {
        if (GameManager.instance) {
            GameManager.instance.levelClear();
        }
    }

    public onGameOverClickedForDebug(): void {
        if (GameManager.instance) {
            GameManager.instance.gameOver();
        }
    }
}
