import GameManager from "../core/GameManager";
import { LevelId } from "../core/GameConfig";

const { ccclass, property } = cc._decorator;

@ccclass
export default class LevelSelectController extends cc.Component {
    @property(cc.Button)
    public worldOneOneButton: cc.Button = null;

    @property(cc.Button)
    public backButton: cc.Button = null;

    protected onLoad(): void {
        this.bindButton(this.worldOneOneButton, this.onWorldOneOneClicked);
        this.bindButton(this.backButton, this.onBackClicked);
    }

    public onWorldOneOneClicked(): void {
        this.selectLevel(LevelId.WorldOneOne);
    }

    public selectLevel(levelId: string): void {
        if (!GameManager.instance) {
            cc.error("[LevelSelectController] Missing GameManager in scene.");
            return;
        }

        GameManager.instance.startGame(levelId);
    }

    public onBackClicked(): void {
        if (!GameManager.instance) {
            cc.error("[LevelSelectController] Missing GameManager in scene.");
            return;
        }

        GameManager.instance.openStartMenu();
    }

    private bindButton(button: cc.Button, handler: Function): void {
        if (!button) {
            return;
        }

        button.node.on("click", handler, this);
    }
}
