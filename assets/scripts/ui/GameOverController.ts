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

    @property
    public createStylizedGameOverUi: boolean = true;

    private scoreValueLabel: cc.Label = null;

    protected onLoad(): void {
        this.bindButton(this.retryButton, this.onRetryClicked);
        this.bindButton(this.menuButton, this.onMenuClicked);

        if (this.createStylizedGameOverUi) {
            this.hideLegacyNodes();
            this.createStylizedGameOver();
        }

        this.refreshScore();
    }

    public refreshScore(): void {
        var score = GameManager.instance ? GameManager.instance.getScore() : 0;
        var text = this.padNumber(score, 6);

        if (this.scoreLabel) {
            this.scoreLabel.string = "SCORE " + text;
        }

        if (this.scoreValueLabel) {
            this.scoreValueLabel.string = text;
        }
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

        GameManager.instance.openLevelSelect();
    }

    private createStylizedGameOver(): void {
        var parent = this.node;
        this.prepareBackground(parent);

        var panel = new cc.Node("StylizedGameOverPanel");
        panel.parent = parent;
        panel.setContentSize(620, 410);
        panel.position = cc.Vec2.ZERO;
        panel.zIndex = 100;
        this.drawPanel(panel, cc.color(16, 28, 40, 232), cc.color(255, 92, 86));

        var title = this.createText("GAME OVER", 58, cc.v2(0, 130), panel, cc.color(255, 92, 86), true);
        title.node.setScale(1.02);

        this.createText("YOUR RUN HAS ENDED", 20, cc.v2(0, 82), panel, cc.color(194, 220, 236), true);

        var scoreCard = new cc.Node("FinalScoreCard");
        scoreCard.parent = panel;
        scoreCard.position = cc.v2(0, 18);
        scoreCard.setContentSize(380, 92);
        this.drawPanel(scoreCard, cc.color(245, 250, 255, 232), cc.color(255, 214, 96));
        this.createText("FINAL SCORE", 18, cc.v2(0, 20), scoreCard, cc.color(76, 88, 102), true);
        this.scoreValueLabel = this.createText("000000", 34, cc.v2(0, -18), scoreCard, cc.color(20, 28, 36), true);

        var retry = this.createPixelButton("RETRY", cc.v2(-105, -120), panel, cc.color(65, 176, 245), cc.color(22, 112, 196), cc.size(160, 56));
        retry.node.on("click", this.onRetryClicked, this);

        var levels = this.createPixelButton("LEVELS", cc.v2(105, -120), panel, cc.color(250, 158, 67), cc.color(206, 84, 22), cc.size(160, 56));
        levels.node.on("click", this.onMenuClicked, this);
    }

    private prepareBackground(parent: cc.Node): void {
        var bg = this.findExistingBackgroundSprite(parent);
        if (bg) {
            bg.active = true;
            bg.setSiblingIndex(0);
            bg.opacity = 255;
            bg.setScale(1);
            var sprite = bg.getComponent(cc.Sprite);
            if (sprite) {
                sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
            }
            bg.setContentSize(this.getVisibleSize(parent));
            bg.position = cc.Vec2.ZERO;
        } else {
            var fallback = new cc.Node("GameOverFallbackBackground");
            fallback.parent = parent;
            fallback.setSiblingIndex(0);
            fallback.setContentSize(this.getVisibleSize(parent));
            fallback.position = cc.Vec2.ZERO;
            var graphics = fallback.addComponent(cc.Graphics);
            graphics.fillColor = cc.color(24, 36, 50);
            graphics.rect(-fallback.width * 0.5, -fallback.height * 0.5, fallback.width, fallback.height);
            graphics.fill();
        }

        var overlay = new cc.Node("GameOverOverlay");
        overlay.parent = parent;
        overlay.setContentSize(this.getVisibleSize(parent));
        overlay.position = cc.Vec2.ZERO;
        overlay.zIndex = 10;
        var overlayGraphics = overlay.addComponent(cc.Graphics);
        overlayGraphics.fillColor = cc.color(0, 0, 0, 88);
        overlayGraphics.rect(-overlay.width * 0.5, -overlay.height * 0.5, overlay.width, overlay.height);
        overlayGraphics.fill();
    }

    private findExistingBackgroundSprite(parent: cc.Node): cc.Node {
        var children = parent.children;
        for (var i = 0; i < children.length; i++) {
            var child = children[i];
            if (child.getComponent(cc.Sprite) && (child.name === "New Sprite" || child.width > 500 || child.height > 350)) {
                return child;
            }
        }

        return null;
    }

    private createPixelButton(text: string, position: cc.Vec2, parent: cc.Node, topColor: cc.Color, bottomColor: cc.Color, size: cc.Size): cc.Button {
        var node = new cc.Node(text + "Button");
        node.parent = parent;
        node.position = position;
        node.setContentSize(size);

        var graphics = node.addComponent(cc.Graphics);
        this.drawPixelButton(graphics, size, topColor, bottomColor);

        var button = node.addComponent(cc.Button);
        button.transition = cc.Button.Transition.SCALE;
        button.zoomScale = 0.95;
        button.duration = 0.08;

        this.createText(text, 25, cc.Vec2.ZERO, node, cc.Color.WHITE, true);
        return button;
    }

    private drawPanel(node: cc.Node, fillColor: cc.Color, accentColor: cc.Color): void {
        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = fillColor;
        graphics.roundRect(-node.width * 0.5, -node.height * 0.5, node.width, node.height, 10);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 6;
        graphics.roundRect(-node.width * 0.5, -node.height * 0.5, node.width, node.height, 10);
        graphics.stroke();
        graphics.strokeColor = accentColor;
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

    private createText(text: string, fontSize: number, position: cc.Vec2, parent: cc.Node, color: cc.Color, bold: boolean): cc.Label {
        var node = new cc.Node(text + "Label");
        node.parent = parent;
        node.position = position;
        node.color = color;

        var label = node.addComponent(cc.Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 6;
        label.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;
        label.enableBold = bold;
        return label;
    }

    private hideLegacyNodes(): void {
        if (this.scoreLabel && this.scoreLabel.node) {
            this.scoreLabel.node.active = false;
        }
        if (this.retryButton && this.retryButton.node) {
            this.retryButton.node.active = false;
        }
        if (this.menuButton && this.menuButton.node) {
            this.menuButton.node.active = false;
        }
    }

    private getVisibleSize(parent: cc.Node): cc.Size {
        var visibleSize = cc.view.getVisibleSize();
        var parentSize = parent.getContentSize();
        return cc.size(Math.max(visibleSize.width || 0, parentSize.width || 0, 960), Math.max(visibleSize.height || 0, parentSize.height || 0, 640));
    }

    private padNumber(value: number, length: number): string {
        var text = Math.max(0, Math.floor(value || 0)).toString();
        while (text.length < length) {
            text = "0" + text;
        }
        return text;
    }

    private bindButton(button: cc.Button, handler: Function): void {
        if (!button) {
            return;
        }

        button.node.on("click", handler, this);
    }
}
