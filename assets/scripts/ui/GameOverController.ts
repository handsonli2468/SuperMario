import GameManager from "../core/GameManager";

const { ccclass, property } = cc._decorator;

@ccclass
export default class GameOverController extends cc.Component {
    @property(cc.Label)
    public scoreLabel: cc.Label = null;

    @property(cc.Button)
    public retryButton: cc.Button = null;

    @property(cc.Button)
    public menuButton: cc.Button = null;

    protected onLoad(): void {
        this.bindButton(this.retryButton, this.onRetryClicked);
        this.bindButton(this.menuButton, this.onMenuClicked);
        this.refreshScore();
    }

    public refreshScore(): void {
        if (!this.scoreLabel) {
            return;
        }

        var score = GameManager.instance ? GameManager.instance.getScore() : 0;
        this.scoreLabel.string = "SCORE " + score.toString();
    }

    public onRetryClicked(): void {
        if (!GameManager.instance) {
            cc.error("[GameOverController] Missing GameManager in scene.");
            return;
        }

        GameManager.instance.retryCurrentLevel();
    }

    public onMenuClicked(): void {
        if (!GameManager.instance) {
            cc.error("[GameOverController] Missing GameManager in scene.");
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
