import GameConfig, { LevelConfig, LevelId } from "../core/GameConfig";
import GameManager from "../core/GameManager";
import FirebaseService, { FirebaseGameProgress, FirebaseLeaderboardEntry } from "../firebase/FirebaseService";

const { ccclass, property } = cc._decorator;

@ccclass
export default class LevelSelectController extends cc.Component {
    @property(cc.Button)
    public worldOneOneButton: cc.Button = null;

    @property(cc.Button)
    public backButton: cc.Button = null;

    @property
    public createDefaultLevelSelectUi: boolean = true;

    private root: cc.Node = null;
    private statusLabel: cc.Label = null;
    private leaderboardList: cc.Node = null;
    private progress: FirebaseGameProgress = null;
    private selectedLeaderboardLevelId: string = LevelId.WorldOneOne;

    protected onLoad(): void {
        this.bindButton(this.worldOneOneButton, this.onWorldOneOneClicked);
        this.bindButton(this.backButton, this.onBackClicked);

        if (this.createDefaultLevelSelectUi) {
            this.hideSceneButtons();
            this.createLevelSelectUi();
            this.loadProgressAndRefresh();
        }
    }

    public onWorldOneOneClicked(): void {
        this.selectLevel(LevelId.WorldOneOne);
    }

    public selectLevel(levelId: string): void {
        if (!this.isLevelUnlocked(levelId)) {
            this.setStatus("CLEAR WORLD 1-1 TO UNLOCK THIS LEVEL");
            return;
        }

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

    private loadProgressAndRefresh(): void {
        this.setStatus("LOADING SAVE DATA...");
        FirebaseService.getGameProgress()
            .then((progress) => {
                this.progress = progress;
                this.refreshLevelCards();
                this.refreshLeaderboard(this.selectedLeaderboardLevelId);
                this.setStatus(FirebaseService.getCurrentUser() ? "SAVE DATA LOADED" : "LOCAL SAVE DATA");
            })
            .catch((error) => {
                cc.warn("[LevelSelectController] Failed to load progress.", error);
                this.progress = this.createDefaultProgress();
                this.refreshLevelCards();
                this.refreshLeaderboard(this.selectedLeaderboardLevelId);
                this.setStatus("SAVE DATA UNAVAILABLE");
            });
    }

    private createLevelSelectUi(): void {
        var parent = this.node;
        this.prepareSceneBackground(parent);

        this.root = new cc.Node("LevelSelectVisualRoot");
        this.root.parent = parent;
        this.root.setContentSize(this.getVisibleSize(parent));
        this.root.position = cc.Vec2.ZERO;

        this.createTitle("SELECT LEVEL", cc.v2(0, 225), this.root);

        var worldPanel = this.createPanel("WorldPanel", cc.v2(-210, -10), cc.size(430, 370), cc.color(255, 174, 86, 226));
        worldPanel.parent = this.root;
        this.createText("WORLD 1", 34, cc.v2(0, 145), worldPanel, cc.Color.WHITE, true);

        var leaderboardPanel = this.createPanel("LeaderboardPanel", cc.v2(265, -10), cc.size(360, 370), cc.color(28, 44, 60, 218));
        leaderboardPanel.parent = this.root;
        this.createText("LEADERBOARD", 28, cc.v2(0, 145), leaderboardPanel, cc.color(255, 236, 170), true);
        this.leaderboardList = new cc.Node("LeaderboardList");
        this.leaderboardList.parent = leaderboardPanel;
        this.leaderboardList.setContentSize(310, 250);
        this.leaderboardList.position = cc.v2(0, 0);

        var back = this.createPixelButton("BACK", cc.v2(-390, 250), this.root, cc.color(146, 159, 174), cc.color(86, 98, 116), cc.size(130, 48));
        back.node.on("click", this.onBackClicked, this);

        this.statusLabel = this.createText("", 18, cc.v2(0, -285), this.root, cc.color(58, 76, 94), true);
    }

    private refreshLevelCards(): void {
        if (!this.root) {
            return;
        }

        var worldPanel = this.root.getChildByName("WorldPanel") || this.root;
        var oldContainer = worldPanel.getChildByName("LevelCardContainer");
        if (oldContainer) {
            oldContainer.destroy();
        }

        var container = new cc.Node("LevelCardContainer");
        container.parent = worldPanel;
        container.position = cc.v2(0, 10);

        for (var i = 0; i < GameConfig.LEVELS.length; i++) {
            var level = GameConfig.LEVELS[i];
            var card = this.createLevelCard(level, cc.v2(0, 70 - i * 120));
            card.parent = container;
        }
    }

    private createLevelCard(level: LevelConfig, position: cc.Vec2): cc.Node {
        var unlocked = this.isLevelUnlocked(level.id);
        var completed = this.isLevelCompleted(level.id);
        var bestScore = this.getBestScore(level.id);

        var card = new cc.Node(level.id + "Card");
        card.position = position;
        card.setContentSize(330, 92);

        var graphics = card.addComponent(cc.Graphics);
        graphics.fillColor = unlocked ? cc.color(245, 249, 250, 245) : cc.color(145, 150, 154, 215);
        graphics.roundRect(-165, -46, 330, 92, 8);
        graphics.fill();
        graphics.strokeColor = unlocked ? cc.Color.BLACK : cc.color(72, 78, 86);
        graphics.lineWidth = 4;
        graphics.roundRect(-165, -46, 330, 92, 8);
        graphics.stroke();

        this.createText(level.displayName.toUpperCase(), 27, cc.v2(-60, 14), card, unlocked ? cc.color(32, 42, 52) : cc.color(230, 230, 230), true);
        this.createText(unlocked ? ("BEST " + this.formatScore(bestScore)) : "LOCKED", 17, cc.v2(-62, -20), card, unlocked ? cc.color(76, 90, 104) : cc.color(245, 220, 120), true);

        if (completed) {
            var clearBadge = this.createBadge("CLEAR", cc.v2(104, 16), card, cc.color(80, 205, 106));
            clearBadge.angle = -8;
        } else if (!unlocked) {
            this.createBadge("LOCK", cc.v2(104, 16), card, cc.color(96, 104, 116));
        }

        var playButton = this.createPixelButton(unlocked ? "PLAY" : "LOCKED", cc.v2(104, -24), card, unlocked ? cc.color(65, 176, 245) : cc.color(125, 130, 138), unlocked ? cc.color(22, 112, 196) : cc.color(82, 88, 96), cc.size(110, 38));
        playButton.interactable = true;
        this.bindLevelCardEvents(card, playButton.node, level.id);

        return card;
    }

    private bindLevelCardEvents(card: cc.Node, buttonNode: cc.Node, levelId: string): void {
        buttonNode.on("click", () => {
            this.selectedLeaderboardLevelId = levelId;
            this.refreshLeaderboard(levelId);
            this.selectLevel(levelId);
        }, this);

        card.on(cc.Node.EventType.MOUSE_ENTER, () => {
            this.selectedLeaderboardLevelId = levelId;
            this.refreshLeaderboard(levelId);
        }, this);
    }

    private refreshLeaderboard(levelId: string): void {
        if (!this.leaderboardList) {
            return;
        }

        this.leaderboardList.removeAllChildren();
        this.createText("LOADING...", 18, cc.v2(0, 88), this.leaderboardList, cc.color(235, 242, 248), false);

        FirebaseService.getLeaderboard(levelId, 8)
            .then((entries) => {
                this.renderLeaderboard(levelId, entries);
            });
    }

    private renderLeaderboard(levelId: string, entries: FirebaseLeaderboardEntry[]): void {
        if (!this.leaderboardList) {
            return;
        }

        this.leaderboardList.removeAllChildren();
        this.createText(GameConfig.getLevel(levelId).displayName.toUpperCase(), 20, cc.v2(0, 108), this.leaderboardList, cc.color(255, 236, 170), true);

        if (!entries || entries.length === 0) {
            this.createText("NO SCORES YET", 18, cc.v2(0, 42), this.leaderboardList, cc.color(235, 242, 248), false);
            return;
        }

        for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            var y = 72 - i * 28;
            var rank = (i + 1) + ".";
            this.createText(rank, 18, cc.v2(-132, y), this.leaderboardList, cc.color(255, 236, 170), true);
            this.createText(this.trimName(entry.displayName), 18, cc.v2(-42, y), this.leaderboardList, cc.Color.WHITE, false);
            this.createText(this.formatScore(entry.score), 18, cc.v2(104, y), this.leaderboardList, cc.color(122, 224, 146), true);
        }
    }

    private isLevelUnlocked(levelId: string): boolean {
        if (levelId === LevelId.WorldOneOne) {
            return true;
        }

        return !!(this.progress && this.progress.unlockedLevels && this.progress.unlockedLevels[levelId]);
    }

    private isLevelCompleted(levelId: string): boolean {
        return !!(this.progress && this.progress.completedLevels && this.progress.completedLevels[levelId]);
    }

    private getBestScore(levelId: string): number {
        return (this.progress && this.progress.bestScores && this.progress.bestScores[levelId]) || 0;
    }

    private createDefaultProgress(): FirebaseGameProgress {
        var progress: FirebaseGameProgress = {
            unlockedLevels: {},
            completedLevels: {},
            bestScores: {},
        };
        progress.unlockedLevels[LevelId.WorldOneOne] = true;
        return progress;
    }

    private prepareSceneBackground(parent: cc.Node): void {
        var background = this.findExistingBackgroundSprite(parent);
        if (!background) {
            this.createFallbackBackground(parent);
            return;
        }

        background.active = true;
        background.setSiblingIndex(0);
        background.opacity = 255;
        background.setScale(1);

        var sprite = background.getComponent(cc.Sprite);
        if (sprite) {
            sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        }

        var visibleSize = this.getVisibleSize(parent);
        background.setContentSize(visibleSize.width * 1.04, visibleSize.height * 1.04);
        background.position = cc.Vec2.ZERO;
    }

    private findExistingBackgroundSprite(parent: cc.Node): cc.Node {
        var children = parent.children;
        for (var i = 0; i < children.length; i++) {
            var child = children[i];
            if (child === this.root) {
                continue;
            }

            var sprite = child.getComponent(cc.Sprite);
            if (sprite && (child.name === "New Sprite" || child.width > 500 || child.height > 350)) {
                return child;
            }
        }

        return null;
    }

    private createFallbackBackground(parent: cc.Node): void {
        var background = new cc.Node("LevelSelectFallbackBackground");
        background.parent = parent;
        background.setSiblingIndex(0);
        background.setContentSize(this.getVisibleSize(parent));
        var graphics = background.addComponent(cc.Graphics);
        graphics.fillColor = cc.color(205, 230, 250);
        graphics.rect(-background.width * 0.5, -background.height * 0.5, background.width, background.height);
        graphics.fill();
    }

    private createPanel(name: string, position: cc.Vec2, size: cc.Size, color: cc.Color): cc.Node {
        var node = new cc.Node(name);
        node.position = position;
        node.setContentSize(size);

        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = color;
        graphics.roundRect(-size.width * 0.5, -size.height * 0.5, size.width, size.height, 10);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 5;
        graphics.roundRect(-size.width * 0.5, -size.height * 0.5, size.width, size.height, 10);
        graphics.stroke();

        return node;
    }

    private createPixelButton(text: string, position: cc.Vec2, parent: cc.Node, topColor: cc.Color, bottomColor: cc.Color, size: cc.Size): cc.Button {
        var node = new cc.Node(text + "Button");
        node.parent = parent;
        node.position = position;
        node.setContentSize(size);

        var graphics = node.addComponent(cc.Graphics);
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

        var button = node.addComponent(cc.Button);
        button.transition = cc.Button.Transition.SCALE;
        button.zoomScale = 0.95;
        button.duration = 0.08;

        var label = this.createText(text, size.height > 44 ? 25 : 18, cc.Vec2.ZERO, node, cc.Color.WHITE, true);
        label.lineHeight = label.fontSize + 4;
        return button;
    }

    private createBadge(text: string, position: cc.Vec2, parent: cc.Node, color: cc.Color): cc.Node {
        var node = new cc.Node(text + "Badge");
        node.parent = parent;
        node.position = position;
        node.setContentSize(82, 32);

        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = color;
        graphics.roundRect(-41, -16, 82, 32, 4);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 3;
        graphics.roundRect(-41, -16, 82, 32, 4);
        graphics.stroke();

        this.createText(text, 16, cc.Vec2.ZERO, node, cc.Color.WHITE, true);
        return node;
    }

    private createTitle(text: string, position: cc.Vec2, parent: cc.Node): void {
        var shadow = this.createText(text, 48, cc.v2(position.x + 4, position.y - 4), parent, cc.color(30, 42, 54, 120), true);
        shadow.node.opacity = 120;
        this.createText(text, 48, position, parent, cc.color(255, 246, 210), true);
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

    private getVisibleSize(parent: cc.Node): cc.Size {
        var visibleSize = cc.view.getVisibleSize();
        var parentSize = parent.getContentSize();
        return cc.size(Math.max(visibleSize.width || 0, parentSize.width || 0, 960), Math.max(visibleSize.height || 0, parentSize.height || 0, 640));
    }

    private setStatus(message: string): void {
        if (this.statusLabel) {
            this.statusLabel.string = message;
        }
    }

    private formatScore(score: number): string {
        var value = Math.max(0, Math.floor(score || 0)).toString();
        while (value.length < 6) {
            value = "0" + value;
        }
        return value;
    }

    private trimName(name: string): string {
        var cleanName = name || "Player";
        return cleanName.length > 12 ? cleanName.substr(0, 12) : cleanName;
    }

    private hideSceneButtons(): void {
        if (this.worldOneOneButton && this.worldOneOneButton.node) {
            this.worldOneOneButton.node.active = false;
        }

        if (this.backButton && this.backButton.node) {
            this.backButton.node.active = false;
        }
    }

    private bindButton(button: cc.Button, handler: Function): void {
        if (!button) {
            return;
        }

        button.node.on("click", handler, this);
    }
}
