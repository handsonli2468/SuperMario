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

    @property(cc.Node)
    public levelClearPanel: cc.Node = null;

    @property(cc.Label)
    public levelClearScoreLabel: cc.Label = null;

    @property(cc.Button)
    public levelClearRetryButton: cc.Button = null;

    @property(cc.Button)
    public levelClearMenuButton: cc.Button = null;

    @property
    public createDefaultLevelClearPanel: boolean = true;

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

        this.ensureLevelClearPanel();

        if (this.levelClearRetryButton) {
            this.levelClearRetryButton.node.on("click", this.onLevelClearRetryClicked, this);
        }

        if (this.levelClearMenuButton) {
            this.levelClearMenuButton.node.on("click", this.onLevelClearMenuClicked, this);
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

        if (this.levelClearRetryButton && this.levelClearRetryButton.node && cc.isValid(this.levelClearRetryButton.node)) {
            this.levelClearRetryButton.node.off("click", this.onLevelClearRetryClicked, this);
        }

        if (this.levelClearMenuButton && this.levelClearMenuButton.node && cc.isValid(this.levelClearMenuButton.node)) {
            this.levelClearMenuButton.node.off("click", this.onLevelClearMenuClicked, this);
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

    public onLevelClearRetryClicked(): void {
        if (GameManager.instance) {
            GameManager.instance.retryCurrentLevel();
        }
    }

    public onLevelClearMenuClicked(): void {
        if (GameManager.instance) {
            GameManager.instance.openLevelSelect();
        }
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
        var isLevelClear = state === GameState.LevelClear;

        if (this.pausePanel) {
            this.pausePanel.active = isPaused && !isLevelClear;
        }

        if (this.pauseButtonLabel) {
            this.pauseButtonLabel.string = isPaused ? "RESUME" : "PAUSE";
        }

        if (this.levelClearPanel) {
            if (isLevelClear) {
                this.updateLevelClearPanelPlacement();
            }

            this.levelClearPanel.active = isLevelClear;
        }

        if (isLevelClear && this.levelClearScoreLabel && GameManager.instance) {
            this.levelClearScoreLabel.string = this.getLevelClearScoreText();
        }
    }

    private ensureLevelClearPanel(): void {
        if (this.levelClearPanel || !this.createDefaultLevelClearPanel) {
            if (this.levelClearPanel) {
                this.levelClearPanel.active = false;
            }
            return;
        }

        var panel = new cc.Node("LevelClearPanel");
        panel.parent = this.getOverlayParent();
        panel.width = 960;
        panel.height = 640;
        panel.position = this.getOverlayCenterPosition(panel.parent);
        panel.opacity = 255;
        panel.zIndex = 999;
        panel.active = false;
        this.applyUiGroup(panel);
        panel.addComponent(cc.BlockInputEvents);

        var background = panel.addComponent(cc.Graphics);
        background.fillColor = cc.color(10, 24, 32, 150);
        background.rect(-panel.width * 0.5, -panel.height * 0.5, panel.width, panel.height);
        background.fill();

        var content = new cc.Node("LevelClearContent");
        content.parent = panel;
        content.width = 760;
        content.height = 360;
        content.position = cc.Vec2.ZERO;
        this.applyUiGroup(content);
        this.addCenterWidget(content);

        var title = this.createPanelLabel("LEVEL CLEARED!", 46, cc.v2(0, 98));
        title.parent = content;

        var score = this.createPanelLabel("TIME 000 x 50 = 000000", 32, cc.v2(0, 10));
        score.parent = content;
        this.levelClearScoreLabel = score.getComponent(cc.Label);

        var retry = this.createPanelButton("RETRY", cc.v2(-92, -122));
        retry.parent = content;
        this.levelClearRetryButton = retry.getComponent(cc.Button);

        var menu = this.createPanelButton("LEVELS", cc.v2(92, -122));
        menu.parent = content;
        this.levelClearMenuButton = menu.getComponent(cc.Button);

        this.levelClearPanel = panel;
    }

    private updateLevelClearPanelPlacement(): void {
        if (!this.levelClearPanel) {
            return;
        }

        var parent = this.levelClearPanel.parent || this.getOverlayParent();
        this.levelClearPanel.parent = parent;
        this.levelClearPanel.position = this.getOverlayCenterPosition(parent);
    }

    private addCenterWidget(node: cc.Node): void {
        var widget = node.addComponent(cc.Widget);
        widget.isAlignHorizontalCenter = true;
        widget.isAlignVerticalCenter = true;
        widget.horizontalCenter = 0;
        widget.verticalCenter = 0;
        widget.alignMode = cc.Widget.AlignMode.ALWAYS;
    }

    private getOverlayParent(): cc.Node {
        var current: cc.Node = this.node;
        while (current) {
            if (current.getComponent(cc.Canvas)) {
                return current;
            }

            current = current.parent;
        }

        var canvas = cc.find("Canvas");
        return canvas || this.node;
    }

    private getOverlayCenterPosition(parent: cc.Node): cc.Vec2 {
        if (!parent) {
            return cc.Vec2.ZERO;
        }

        var mainCamera = parent.getChildByName("Main Camera");
        if (mainCamera && mainCamera.getComponent(cc.Camera)) {
            return cc.v2(mainCamera.x, mainCamera.y);
        }

        return cc.Vec2.ZERO;
    }

    private applyUiGroup(node: cc.Node): void {
        if (!node || !this.node) {
            return;
        }

        node.group = this.node.group;
    }

    private createPanelLabel(text: string, fontSize: number, position: cc.Vec2): cc.Node {
        var node = new cc.Node(text);
        node.position = position;
        node.color = cc.Color.WHITE;
        this.applyUiGroup(node);

        var label = node.addComponent(cc.Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 4;
        label.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;

        return node;
    }

    private getLevelClearScoreText(): string {
        if (!GameManager.instance) {
            return "TIME 000 x 50 = 000000";
        }

        var timeBonus = GameManager.instance.getTimeRemaining() * 50;
        return "TIME " + this.padNumber(GameManager.instance.getTimeRemaining(), 3)
            + " x 50 = " + this.padNumber(timeBonus, 6)
            + "\nTOTAL SCORE " + this.padNumber(GameManager.instance.getScore(), 6);
    }

    private createPanelButton(text: string, position: cc.Vec2): cc.Node {
        var node = new cc.Node(text + "Button");
        node.position = position;
        node.width = 132;
        node.height = 46;
        node.color = cc.color(120, 120, 120);
        this.applyUiGroup(node);

        var background = node.addComponent(cc.Graphics);
        background.fillColor = cc.color(120, 120, 120, 255);
        background.rect(-node.width * 0.5, -node.height * 0.5, node.width, node.height);
        background.fill();

        var button = node.addComponent(cc.Button);
        button.transition = cc.Button.Transition.COLOR;

        var labelNode = this.createPanelLabel(text, 22, cc.Vec2.ZERO);
        labelNode.parent = node;

        return node;
    }

    private padNumber(value: number, length: number): string {
        var text = Math.max(0, value).toString();
        while (text.length < length) {
            text = "0" + text;
        }

        return text;
    }
}
