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

    @property
    public createStylizedHud: boolean = true;

    private hudRoot: cc.Node = null;
    private stylizedLifeValueLabel: cc.Label = null;
    private stylizedScoreValueLabel: cc.Label = null;
    private stylizedTimerValueLabel: cc.Label = null;

    protected onLoad(): void {
        if (this.createStylizedHud) {
            this.createStylizedGameHud();
        }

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

        if (this.stylizedScoreValueLabel) {
            this.stylizedScoreValueLabel.string = this.padNumber(score, 6);
        }
    }

    private onLifeChanged(life: number): void {
        if (this.lifeLabel) {
            this.lifeLabel.string = this.lifePrefix + life.toString();
        }

        if (this.stylizedLifeValueLabel) {
            this.stylizedLifeValueLabel.string = life.toString();
        }
    }

    private onTimerChanged(timeRemaining: number): void {
        if (this.timerLabel) {
            this.timerLabel.string = this.timerPrefix + Math.max(0, timeRemaining).toString();
        }

        if (this.stylizedTimerValueLabel) {
            this.stylizedTimerValueLabel.string = this.padNumber(Math.max(0, timeRemaining), 3);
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
        background.fillColor = cc.color(18, 34, 44, 116);
        background.rect(-panel.width * 0.5, -panel.height * 0.5, panel.width, panel.height);
        background.fill();

        var content = new cc.Node("LevelClearContent");
        content.parent = panel;
        content.width = 720;
        content.height = 390;
        content.position = cc.Vec2.ZERO;
        this.applyUiGroup(content);
        this.addCenterWidget(content);
        this.drawPanelBox(content, cc.color(14, 24, 32, 228), cc.color(255, 202, 86));

        var title = this.createPanelLabel("LEVEL CLEARED!", 46, cc.v2(0, 118));
        title.color = cc.color(255, 236, 170);
        title.parent = content;

        var score = this.createPanelLabel("TIME 000 x 50 = 000000", 30, cc.v2(0, 20));
        score.parent = content;
        this.levelClearScoreLabel = score.getComponent(cc.Label);

        var hint = this.createPanelLabel("PROGRESS SAVED  |  SCORE SUBMITTED", 18, cc.v2(0, -70));
        hint.color = cc.color(160, 220, 255);
        hint.parent = content;

        var retry = this.createPanelButton("RETRY", cc.v2(-110, -136));
        retry.parent = content;
        this.levelClearRetryButton = retry.getComponent(cc.Button);

        var menu = this.createPanelButton("LEVELS", cc.v2(110, -136));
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
        label.enableBold = true;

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
        node.width = 160;
        node.height = 52;
        node.color = cc.Color.WHITE;
        this.applyUiGroup(node);

        var background = node.addComponent(cc.Graphics);
        this.drawPixelButton(background, cc.size(node.width, node.height), cc.color(64, 176, 245), cc.color(18, 100, 182));

        var button = node.addComponent(cc.Button);
        button.transition = cc.Button.Transition.SCALE;
        button.zoomScale = 0.95;
        button.duration = 0.08;

        var labelNode = this.createPanelLabel(text, 24, cc.Vec2.ZERO);
        labelNode.parent = node;

        return node;
    }

    private createStylizedGameHud(): void {
        this.hideLegacyHudNodes();

        var parent = this.getOverlayParent();
        this.hudRoot = new cc.Node("StylizedHUD");
        this.hudRoot.parent = parent;
        this.hudRoot.setContentSize(820, 64);
        this.hudRoot.position = this.getHudRootPosition(parent);
        this.hudRoot.zIndex = 800;
        this.applyUiGroup(this.hudRoot);

        var bar = this.hudRoot.addComponent(cc.Graphics);
        bar.fillColor = cc.color(8, 18, 28, 132);
        bar.roundRect(-410, -32, 820, 64, 8);
        bar.fill();
        bar.strokeColor = cc.color(255, 255, 255, 58);
        bar.lineWidth = 2;
        bar.roundRect(-410, -32, 820, 64, 8);
        bar.stroke();

        this.stylizedLifeValueLabel = this.createHudStat("LIFE", "3", cc.v2(-315, 0), cc.color(255, 98, 92), 150);
        this.stylizedScoreValueLabel = this.createHudStat("SCORE", "000000", cc.v2(-92, 0), cc.color(255, 215, 92), 230);
        this.stylizedTimerValueLabel = this.createHudStat("TIME", "300", cc.v2(150, 0), cc.color(110, 218, 255), 150);

        if (this.pauseButton) {
            this.pauseButton.node.active = true;
            this.pauseButton.node.parent = this.hudRoot;
            this.pauseButton.node.position = cc.v2(350, 0);
            this.pauseButton.node.setContentSize(86, 40);
            this.restyleExistingPauseButton();
        }
    }

    private getHudRootPosition(parent: cc.Node): cc.Vec2 {
        var cameraCenter = this.getOverlayCenterPosition(parent);
        var visibleHeight = parent && parent.height > 0 ? parent.height : 640;
        return cc.v2(cameraCenter.x, cameraCenter.y + visibleHeight * 0.5 - 42);
    }

    private createHudStat(title: string, value: string, position: cc.Vec2, accent: cc.Color, width: number): cc.Label {
        var node = new cc.Node(title + "HudStat");
        node.parent = this.hudRoot;
        node.position = position;
        node.setContentSize(width, 46);
        this.applyUiGroup(node);

        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = cc.color(18, 31, 43, 218);
        graphics.roundRect(-width * 0.5, -23, width, 46, 6);
        graphics.fill();
        graphics.fillColor = accent;
        graphics.rect(-width * 0.5, -23, 7, 46);
        graphics.fill();
        graphics.strokeColor = cc.color(255, 255, 255, 70);
        graphics.lineWidth = 2;
        graphics.roundRect(-width * 0.5, -23, width, 46, 6);
        graphics.stroke();

        var titleX = -width * 0.5 + 45;
        var valueX = title === "SCORE" ? 34 : 32;

        var titleLabel = this.createPanelLabel(title, 13, cc.v2(titleX, 9));
        titleLabel.color = cc.color(188, 207, 220);
        titleLabel.parent = node;

        var valueNode = this.createPanelLabel(value, title === "SCORE" ? 25 : 24, cc.v2(valueX, -8));
        valueNode.color = cc.Color.WHITE;
        valueNode.parent = node;
        return valueNode.getComponent(cc.Label);
    }

    private hideLegacyHudNodes(): void {
        if (this.lifeLabel && this.lifeLabel.node) {
            this.lifeLabel.node.active = false;
        }
        if (this.scoreLabel && this.scoreLabel.node) {
            this.scoreLabel.node.active = false;
        }
        if (this.timerLabel && this.timerLabel.node) {
            this.timerLabel.node.active = false;
        }
    }

    private restyleExistingPauseButton(): void {
        if (!this.pauseButton || !this.pauseButton.node) {
            return;
        }

        var graphics = this.pauseButton.node.getComponent(cc.Graphics) || this.pauseButton.node.addComponent(cc.Graphics);
        this.drawPixelButton(graphics, cc.size(86, 40), cc.color(248, 158, 70), cc.color(202, 82, 22));

        var sprite = this.pauseButton.node.getComponent(cc.Sprite);
        if (sprite) {
            sprite.enabled = false;
        }

        var widget = this.pauseButton.node.getComponent(cc.Widget);
        if (widget) {
            widget.enabled = false;
        }

        if (this.pauseButtonLabel) {
            this.pauseButtonLabel.fontSize = 17;
            this.pauseButtonLabel.lineHeight = 21;
            this.pauseButtonLabel.enableBold = true;
            this.pauseButtonLabel.node.color = cc.Color.WHITE;
            this.pauseButtonLabel.node.position = cc.Vec2.ZERO;
        }
    }

    private drawPanelBox(node: cc.Node, fillColor: cc.Color, strokeColor: cc.Color): void {
        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = fillColor;
        graphics.roundRect(-node.width * 0.5, -node.height * 0.5, node.width, node.height, 10);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 6;
        graphics.roundRect(-node.width * 0.5, -node.height * 0.5, node.width, node.height, 10);
        graphics.stroke();
        graphics.strokeColor = strokeColor;
        graphics.lineWidth = 3;
        graphics.roundRect(-node.width * 0.5 + 16, -node.height * 0.5 + 16, node.width - 32, node.height - 32, 6);
        graphics.stroke();
    }

    private drawPixelButton(graphics: cc.Graphics, size: cc.Size, topColor: cc.Color, bottomColor: cc.Color): void {
        graphics.clear();
        graphics.fillColor = topColor;
        graphics.roundRect(-size.width * 0.5, -size.height * 0.5, size.width, size.height, 4);
        graphics.fill();
        graphics.fillColor = bottomColor;
        graphics.rect(-size.width * 0.5, -size.height * 0.5, size.width, size.height * 0.3);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 4;
        graphics.roundRect(-size.width * 0.5, -size.height * 0.5, size.width, size.height, 4);
        graphics.stroke();
        graphics.strokeColor = cc.color(255, 255, 255, 140);
        graphics.lineWidth = 2;
        graphics.roundRect(-size.width * 0.5 + 8, -size.height * 0.5 + 8, size.width - 16, size.height - 16, 2);
        graphics.stroke();
    }

    private padNumber(value: number, length: number): string {
        var text = Math.max(0, value).toString();
        while (text.length < length) {
            text = "0" + text;
        }

        return text;
    }
}
