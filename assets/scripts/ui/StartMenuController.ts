import GameManager from "../core/GameManager";

const { ccclass, property } = cc._decorator;

@ccclass
export default class StartMenuController extends cc.Component {
    @property(cc.Button)
    public startButton: cc.Button = null;

    @property(cc.Button)
    public levelSelectButton: cc.Button = null;

    protected onLoad(): void {
        this.bindButton(this.startButton, this.onStartClicked);
        this.bindButton(this.levelSelectButton, this.onLevelSelectClicked);
    }

    public onStartClicked(): void {
        if (!GameManager.instance) {
            cc.error("[StartMenuController] Missing GameManager in scene.");
            return;
        }

        GameManager.instance.openLevelSelect();
    }

    public onLevelSelectClicked(): void {
        this.onStartClicked();
    }

    private bindButton(button: cc.Button, handler: Function): void {
        if (!button) {
            return;
        }

        button.node.on("click", handler, this);
    }
}
