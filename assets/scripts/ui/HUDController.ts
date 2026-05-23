import EventBus, { GameEvent } from "../core/EventBus";
import { GameState } from "../core/GameConfig";
import GameManager from "../core/GameManager";

const { ccclass, property } = cc._decorator;

@ccclass
export default class HUDController extends cc.Component {
    @property(cc.Label)
    public lifeLabel: cc.Label = null;

    @property(cc.Label)
    public scoreLabel: cc.Label = null;

    @property(cc.Label)
    public timerLabel: cc.Label = null;

    @property(cc.Button)
    public pauseButton: cc.Button = null;

    @property(cc.Node)
    public pausePanel: cc.Node = null;

    @property(cc.Label)
    public pauseButtonLabel: cc.Label = null;

    @property
    public scorePrefix: string = "SCORE ";

    @property
    public lifePrefix: string = "LIFE ";

    @property
    public timerPrefix: string = "TIME ";

    protected onLoad(): void {
        if (this.pauseButton) {
            this.pauseButton.node.on("click", this.onPauseClicked, this);
        }

        if (this.pausePanel) {
            this.pausePanel.active = false;
        }
    }

    protected onEnable(): void {
        EventBus.on(GameEvent.ScoreChanged, this.onScoreChanged, this);
        EventBus.on(GameEvent.LifeChanged, this.onLifeChanged, this);
        EventBus.on(GameEvent.TimerChanged, this.onTimerChanged, this);
        EventBus.on(GameEvent.GameStateChanged, this.onGameStateChanged, this);
        this.refreshAll();
    }

    protected onDisable(): void {
        EventBus.off(GameEvent.ScoreChanged, this.onScoreChanged, this);
        EventBus.off(GameEvent.LifeChanged, this.onLifeChanged, this);
        EventBus.off(GameEvent.TimerChanged, this.onTimerChanged, this);
        EventBus.off(GameEvent.GameStateChanged, this.onGameStateChanged, this);
    }

    protected onDestroy(): void {
        if (this.pauseButton && this.pauseButton.node && cc.isValid(this.pauseButton.node)) {
            this.pauseButton.node.off("click", this.onPauseClicked, this);
        }
    }

    public refreshAll(): void {
        if (!GameManager.instance) {
            this.onScoreChanged(0);
            this.onLifeChanged(0);
            this.onTimerChanged(0);
            this.onGameStateChanged(GameState.Playing);
            return;
        }

        this.onScoreChanged(GameManager.instance.getScore());
        this.onLifeChanged(GameManager.instance.getLife());
        this.onTimerChanged(GameManager.instance.getTimeRemaining());
        this.onGameStateChanged(GameManager.instance.getState());
    }

    public onPauseClicked(): void {
        if (!GameManager.instance) {
            cc.error("[HUDController] Missing GameManager in scene.");
            return;
        }

        GameManager.instance.togglePause();
    }

    private onScoreChanged(score: number): void {
        if (this.scoreLabel) {
            this.scoreLabel.string = this.scorePrefix + this.padNumber(score, 6);
        }
    }

    private onLifeChanged(life: number): void {
        if (this.lifeLabel) {
            this.lifeLabel.string = this.lifePrefix + life.toString();
        }
    }

    private onTimerChanged(timeRemaining: number): void {
        if (this.timerLabel) {
            this.timerLabel.string = this.timerPrefix + Math.max(0, timeRemaining).toString();
        }
    }

    private onGameStateChanged(state: GameState): void {
        var isPaused = state === GameState.Paused;

        if (this.pausePanel) {
            this.pausePanel.active = isPaused;
        }

        if (this.pauseButtonLabel) {
            this.pauseButtonLabel.string = isPaused ? "RESUME" : "PAUSE";
        }
    }

    private padNumber(value: number, length: number): string {
        var text = Math.max(0, value).toString();
        while (text.length < length) {
            text = "0" + text;
        }

        return text;
    }
}
