import GameManager from "../core/GameManager";
import FirebaseService, { FirebaseUserProfile } from "../firebase/FirebaseService";

const { ccclass, property } = cc._decorator;

enum AuthPanelMode {
    Login = "LOGIN",
    SignUp = "SIGN UP",
}

@ccclass
export default class StartMenuController extends cc.Component {
    @property(cc.Button)
    public startButton: cc.Button = null;

    @property(cc.Button)
    public levelSelectButton: cc.Button = null;

    @property
    public createDefaultLoginPanel: boolean = true;

    private emailEditBox: cc.EditBox = null;
    private passwordEditBox: cc.EditBox = null;
    private displayNameEditBox: cc.EditBox = null;
    private displayNameEditBoxNode: cc.Node = null;
    private loginPanel: cc.Node = null;
    private loggedInPanel: cc.Node = null;
    private mainMenuRoot: cc.Node = null;
    private authPanelRoot: cc.Node = null;
    private authTitleLabel: cc.Label = null;
    private signedInLabel: cc.Label = null;
    private playButtonNode: cc.Node = null;
    private logoutButtonNode: cc.Node = null;
    private statusLabel: cc.Label = null;
    private userLabel: cc.Label = null;
    private isFirebaseReady: boolean = false;
    private currentAuthMode: AuthPanelMode = AuthPanelMode.Login;
    private authStateCallback: (user: FirebaseUserProfile) => void = null;
    private readonly inputTextColor: cc.Color = cc.color(24, 28, 32);
    private readonly inputPlaceholderColor: cc.Color = cc.color(95, 103, 112);
    private readonly inputFontSize: number = 20;
    private readonly inputHorizontalPadding: number = 18;

    protected onLoad(): void {
        this.bindButton(this.startButton, this.onStartClicked);
        this.bindButton(this.levelSelectButton, this.onLevelSelectClicked);

        if (this.createDefaultLoginPanel) {
            this.createLoginUi();
        }

        this.setStatus("Firebase initializing...");
        FirebaseService.initialize()
            .then(() => {
                this.isFirebaseReady = true;
                this.setStatus("Ready");
                this.authStateCallback = (user: FirebaseUserProfile) => {
                    this.onAuthStateChanged(user);
                };
                FirebaseService.onAuthStateChanged(this.authStateCallback);
            })
            .catch((error) => {
                this.isFirebaseReady = false;
                this.setStatus(this.getReadableFirebaseError(error));
            });
    }

    protected onDestroy(): void {
        if (this.authStateCallback) {
            FirebaseService.offAuthStateChanged(this.authStateCallback);
        }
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

    public onSignUpClicked(): void {
        if (!this.ensureFirebaseReady()) {
            return;
        }

        var email = this.getEditBoxText(this.emailEditBox);
        var password = this.getEditBoxText(this.passwordEditBox);
        var displayName = this.getEditBoxText(this.displayNameEditBox);

        if (!this.validateAuthInput(email, password, true)) {
            return;
        }

        this.setStatus("Signing up...");
        FirebaseService.signUp(email, password, displayName)
            .then(() => {
                this.setStatus("Signed up");
            })
            .catch((error) => {
                this.setStatus(this.getReadableFirebaseError(error));
            });
    }

    public onLoginClicked(): void {
        if (!this.ensureFirebaseReady()) {
            return;
        }

        var email = this.getEditBoxText(this.emailEditBox);
        var password = this.getEditBoxText(this.passwordEditBox);

        if (!this.validateAuthInput(email, password, false)) {
            return;
        }

        this.setStatus("Logging in...");
        FirebaseService.login(email, password)
            .then(() => {
                this.setStatus("Logged in");
            })
            .catch((error) => {
                this.setStatus(this.getReadableFirebaseError(error));
            });
    }

    public onLogoutClicked(): void {
        if (!this.ensureFirebaseReady()) {
            return;
        }

        this.setStatus("Logging out...");
        FirebaseService.logout()
            .then(() => {
                this.setStatus("Logged out");
            })
            .catch((error) => {
                this.setStatus(this.getReadableFirebaseError(error));
            });
    }

    private bindButton(button: cc.Button, handler: Function): void {
        if (!button) {
            return;
        }

        button.node.on("click", handler, this);
    }

    private createLoginUi(): void {
        var parent = this.node;

        if (this.startButton) {
            this.startButton.node.active = false;
        }

        if (this.levelSelectButton) {
            this.levelSelectButton.node.active = false;
        }

        this.mainMenuRoot = new cc.Node("StartMenuVisualRoot");
        this.mainMenuRoot.parent = parent;
        this.mainMenuRoot.setContentSize(this.getMenuVisibleSize(parent));
        this.mainMenuRoot.position = cc.Vec2.ZERO;

        if (!this.prepareSceneBackground(parent)) {
            this.createMenuBackground(this.mainMenuRoot);
        }
        this.createTitle(this.mainMenuRoot);

        var loginButton = this.createPixelButton("LOG IN", cc.v2(-150, -135), this.mainMenuRoot, cc.color(65, 176, 245), cc.color(22, 112, 196), cc.size(170, 62));
        loginButton.node.on("click", () => {
            this.openAuthPanel(AuthPanelMode.Login);
        }, this);

        var signUpButton = this.createPixelButton("SIGN UP", cc.v2(150, -135), this.mainMenuRoot, cc.color(250, 158, 67), cc.color(216, 96, 24), cc.size(170, 62));
        signUpButton.node.on("click", () => {
            this.openAuthPanel(AuthPanelMode.SignUp);
        }, this);

        this.playButtonNode = this.createPixelButton("PLAY", cc.v2(0, -218), this.mainMenuRoot, cc.color(98, 205, 116), cc.color(34, 136, 58), cc.size(170, 54)).node;
        this.playButtonNode.on("click", this.onStartClicked, this);

        this.logoutButtonNode = this.createPixelButton("LOGOUT", cc.v2(210, 250), this.mainMenuRoot, cc.color(155, 164, 176), cc.color(95, 105, 120), cc.size(132, 44)).node;
        this.logoutButtonNode.on("click", this.onLogoutClicked, this);

        this.signedInLabel = this.createText("", 20, cc.v2(0, -270), this.mainMenuRoot, cc.color(66, 82, 96));

        this.authPanelRoot = new cc.Node("AuthDialog");
        this.authPanelRoot.parent = parent;
        this.authPanelRoot.setContentSize(470, 430);
        this.authPanelRoot.position = cc.v2(0, 0);
        this.authPanelRoot.active = false;

        this.createAuthPanelBackground(this.authPanelRoot);
        this.authTitleLabel = this.createText("LOG IN", 34, cc.v2(0, 155), this.authPanelRoot, cc.Color.WHITE);

        var closeButton = this.createPixelButton("X", cc.v2(200, 172), this.authPanelRoot, cc.color(251, 148, 37), cc.color(192, 76, 18), cc.size(42, 42));
        closeButton.node.on("click", this.closeAuthPanel, this);

        this.emailEditBox = this.createEditBox("EMAIL", cc.v2(0, 78), false, this.authPanelRoot, cc.EditBox.InputMode.EMAIL_ADDR);
        this.displayNameEditBox = this.createEditBox("USERNAME", cc.v2(0, 8), false, this.authPanelRoot, cc.EditBox.InputMode.SINGLE_LINE);
        this.displayNameEditBoxNode = this.displayNameEditBox.node;
        this.passwordEditBox = this.createEditBox("PASSWORD", cc.v2(0, -62), true, this.authPanelRoot, cc.EditBox.InputMode.SINGLE_LINE);

        var enterButton = this.createPixelButton("ENTER", cc.v2(0, -142), this.authPanelRoot, cc.color(250, 145, 30), cc.color(196, 79, 17), cc.size(145, 52));
        enterButton.node.on("click", this.onAuthEnterClicked, this);

        this.statusLabel = this.createText("", 16, cc.v2(0, -198), this.authPanelRoot, cc.color(255, 246, 210));

        this.updateMainMenuForUser(FirebaseService.getCurrentUser());
    }

    private createMenuBackground(parent: cc.Node): void {
        var background = new cc.Node("PaintedMenuBackground");
        background.parent = parent;
        background.setContentSize(parent.width || 960, parent.height || 640);

        var graphics = background.addComponent(cc.Graphics);
        var width = background.width;
        var height = background.height;
        var left = -width * 0.5;
        var bottom = -height * 0.5;

        graphics.fillColor = cc.color(219, 236, 252);
        graphics.rect(left, bottom, width, height);
        graphics.fill();

        graphics.fillColor = cc.color(198, 229, 209, 150);
        this.drawHill(graphics, left + 95, bottom + 110, 115, 210);
        this.drawHill(graphics, left + 190, bottom + 82, 145, 158);
        this.drawHill(graphics, left + 760, bottom + 80, 120, 180);

        this.drawMenuBlock(graphics, -120, 90, 190, 180, cc.color(236, 243, 246, 180));
        this.drawMenuBlock(graphics, 60, 145, 210, 190, cc.color(205, 231, 246, 180));
        this.drawMenuBlock(graphics, 258, 70, 160, 170, cc.color(222, 239, 199, 185));

        graphics.fillColor = cc.color(246, 229, 210);
        graphics.rect(left, bottom, width, 72);
        graphics.fill();
        graphics.strokeColor = cc.color(190, 157, 123);
        graphics.lineWidth = 3;
        graphics.moveTo(left, bottom + 72);
        graphics.lineTo(left + width, bottom + 72);
        graphics.stroke();
    }

    private prepareSceneBackground(parent: cc.Node): boolean {
        var background = this.findExistingBackgroundSprite(parent);
        if (!background) {
            return false;
        }

        background.active = true;
        background.setSiblingIndex(0);
        background.opacity = 255;
        background.setScale(1);

        var sprite = background.getComponent(cc.Sprite);
        if (sprite) {
            sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        }

        var visibleSize = this.getMenuVisibleSize(parent);
        background.setContentSize(visibleSize.width * 1.04, visibleSize.height * 1.04);
        background.position = cc.Vec2.ZERO;
        return true;
    }

    private getMenuVisibleSize(parent: cc.Node): cc.Size {
        var visibleSize = cc.view.getVisibleSize();
        var parentSize = parent.getContentSize();
        var width = Math.max(visibleSize.width || 0, parentSize.width || 0, 960);
        var height = Math.max(visibleSize.height || 0, parentSize.height || 0, 640);
        return cc.size(width, height);
    }

    private findExistingBackgroundSprite(parent: cc.Node): cc.Node {
        var children = parent.children;
        for (var i = 0; i < children.length; i++) {
            var child = children[i];
            if (child === this.mainMenuRoot || child === this.authPanelRoot) {
                continue;
            }

            var sprite = child.getComponent(cc.Sprite);
            if (!sprite) {
                continue;
            }

            if (child.name === "New Sprite" || child.width >= 500 || child.height >= 350) {
                return child;
            }
        }

        return null;
    }

    private drawHill(graphics: cc.Graphics, x: number, y: number, width: number, height: number): void {
        graphics.roundRect(x - width * 0.5, y - height * 0.5, width, height, width * 0.5);
        graphics.fill();
    }

    private drawMenuBlock(graphics: cc.Graphics, x: number, y: number, width: number, height: number, color: cc.Color): void {
        graphics.fillColor = color;
        graphics.rect(x - width * 0.5, y - height * 0.5, width, height);
        graphics.fill();
        graphics.strokeColor = cc.color(172, 184, 194, 110);
        graphics.lineWidth = 4;
        graphics.rect(x - width * 0.5, y - height * 0.5, width, height);
        graphics.stroke();
    }

    private createTitle(parent: cc.Node): void {
        var shadow = this.createText("SUPER", 56, cc.v2(0, 154), parent, cc.color(130, 98, 66));
        shadow.node.opacity = 80;
        shadow.node.setScale(1.05);

        var superLabel = this.createText("SUPER", 54, cc.v2(0, 160), parent, cc.color(255, 135, 48));
        superLabel.enableBold = true;

        var marioLabel = this.createText("MARIO BROS.", 62, cc.v2(0, 92), parent, cc.color(42, 166, 96));
        marioLabel.enableBold = true;

        var outline = new cc.Node("TitleOutline");
        outline.parent = parent;
        outline.position = cc.v2(0, 92);
        outline.setContentSize(500, 94);
        var graphics = outline.addComponent(cc.Graphics);
        graphics.strokeColor = cc.color(35, 88, 120, 70);
        graphics.lineWidth = 3;
        graphics.roundRect(-250, -47, 500, 94, 10);
        graphics.stroke();
    }

    private createAuthPanelBackground(node: cc.Node): void {
        var graphics = node.addComponent(cc.Graphics);
        var width = node.width;
        var height = node.height;

        graphics.fillColor = cc.color(255, 164, 79, 244);
        graphics.roundRect(-width * 0.5, -height * 0.5, width, height, 8);
        graphics.fill();

        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 5;
        graphics.roundRect(-width * 0.5, -height * 0.5, width, height, 8);
        graphics.stroke();

        graphics.strokeColor = cc.color(255, 220, 122);
        graphics.lineWidth = 4;
        graphics.roundRect(-width * 0.5 + 24, -height * 0.5 + 24, width - 48, height - 48, 4);
        graphics.stroke();

        var cornerPositions = [
            cc.v2(-width * 0.5 + 26, height * 0.5 - 26),
            cc.v2(width * 0.5 - 26, height * 0.5 - 26),
            cc.v2(-width * 0.5 + 26, -height * 0.5 + 26),
            cc.v2(width * 0.5 - 26, -height * 0.5 + 26),
        ];

        for (var i = 0; i < cornerPositions.length; i++) {
            this.createScrew(cornerPositions[i], node);
        }
    }

    private createScrew(position: cc.Vec2, parent: cc.Node): void {
        var node = new cc.Node("PanelScrew");
        node.parent = parent;
        node.position = position;
        node.setContentSize(24, 24);

        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = cc.Color.WHITE;
        graphics.circle(0, 0, 11);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 3;
        graphics.circle(0, 0, 11);
        graphics.stroke();
        graphics.moveTo(-6, -6);
        graphics.lineTo(6, 6);
        graphics.moveTo(-6, 6);
        graphics.lineTo(6, -6);
        graphics.stroke();
    }

    private createPixelButton(text: string, position: cc.Vec2, parent: cc.Node, topColor: cc.Color, bottomColor: cc.Color, size: cc.Size): cc.Button {
        var node = new cc.Node(text.replace(/\s/g, "") + "PixelButton");
        node.parent = parent;
        node.position = position;
        node.setContentSize(size);

        var graphics = node.addComponent(cc.Graphics);
        this.drawPixelButton(graphics, size, topColor, bottomColor);

        var button = node.addComponent(cc.Button);
        button.transition = cc.Button.Transition.SCALE;
        button.duration = 0.08;
        button.zoomScale = 0.95;

        var label = this.createText(text, size.height > 56 ? 30 : 24, cc.Vec2.ZERO, node, cc.Color.WHITE);
        label.enableBold = true;
        label.node.color = cc.Color.WHITE;
        this.bindPixelButtonHover(node, graphics, size, topColor, bottomColor);
        return button;
    }

    private drawPixelButton(graphics: cc.Graphics, size: cc.Size, topColor: cc.Color, bottomColor: cc.Color): void {
        graphics.clear();
        graphics.fillColor = topColor;
        graphics.roundRect(-size.width * 0.5, -size.height * 0.5, size.width, size.height, 4);
        graphics.fill();
        graphics.fillColor = bottomColor;
        graphics.rect(-size.width * 0.5, -size.height * 0.5, size.width, size.height * 0.28);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 4;
        graphics.roundRect(-size.width * 0.5, -size.height * 0.5, size.width, size.height, 4);
        graphics.stroke();
        graphics.strokeColor = cc.color(255, 255, 255, 160);
        graphics.lineWidth = 2;
        graphics.roundRect(-size.width * 0.5 + 8, -size.height * 0.5 + 8, size.width - 16, size.height - 16, 2);
        graphics.stroke();
    }

    private bindPixelButtonHover(node: cc.Node, graphics: cc.Graphics, size: cc.Size, topColor: cc.Color, bottomColor: cc.Color): void {
        var hoverTop = this.shiftColor(topColor, 24);
        var hoverBottom = this.shiftColor(bottomColor, 18);
        var pressedTop = this.shiftColor(topColor, -18);
        var pressedBottom = this.shiftColor(bottomColor, -18);

        node.on(cc.Node.EventType.MOUSE_ENTER, () => {
            this.drawPixelButton(graphics, size, hoverTop, hoverBottom);
        }, this);
        node.on(cc.Node.EventType.MOUSE_LEAVE, () => {
            this.drawPixelButton(graphics, size, topColor, bottomColor);
        }, this);
        node.on(cc.Node.EventType.TOUCH_START, () => {
            this.drawPixelButton(graphics, size, pressedTop, pressedBottom);
        }, this);
        node.on(cc.Node.EventType.TOUCH_END, () => {
            this.drawPixelButton(graphics, size, hoverTop, hoverBottom);
        }, this);
        node.on(cc.Node.EventType.TOUCH_CANCEL, () => {
            this.drawPixelButton(graphics, size, topColor, bottomColor);
        }, this);
    }

    private shiftColor(color: cc.Color, amount: number): cc.Color {
        return cc.color(
            this.clampColor(color.r + amount),
            this.clampColor(color.g + amount),
            this.clampColor(color.b + amount),
            color.a
        );
    }

    private clampColor(value: number): number {
        return Math.max(0, Math.min(255, value));
    }

    private createPanelBackground(node: cc.Node, color: cc.Color): void {
        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = color;
        graphics.roundRect(-node.width * 0.5, -node.height * 0.5, node.width, node.height, 8);
        graphics.fill();
    }

    private createEditBox(placeholder: string, position: cc.Vec2, password: boolean, parent: cc.Node, inputMode: cc.EditBox.InputMode = cc.EditBox.InputMode.EMAIL_ADDR): cc.EditBox {
        var node = new cc.Node(placeholder + "EditBox");
        node.parent = parent;
        node.position = position;
        node.setContentSize(285, 58);
        node.color = cc.Color.BLACK;

        this.createInputBackground(node);

        var editBox = node.addComponent(cc.EditBox);
        editBox.placeholder = placeholder;
        editBox.fontSize = this.inputFontSize;
        editBox.placeholderFontSize = this.inputFontSize;
        editBox.lineHeight = node.height;
        editBox.fontColor = this.inputTextColor;
        editBox.placeholderFontColor = this.inputPlaceholderColor;
        editBox.inputFlag = password ? cc.EditBox.InputFlag.PASSWORD : cc.EditBox.InputFlag.DEFAULT;
        editBox.inputMode = password ? cc.EditBox.InputMode.SINGLE_LINE : inputMode;
        this.createCustomPlaceholder(editBox, placeholder);
        this.bindEditBoxPlaceholderEvents(editBox);
        this.applyEditBoxTextColors(editBox);
        return editBox;
    }

    private applyEditBoxTextColors(editBox: cc.EditBox): void {
        this.paintEditBoxText(editBox);
        this.scheduleOnce(() => this.paintEditBoxText(editBox), 0);
        this.scheduleOnce(() => this.paintEditBoxText(editBox), 0.1);
    }

    private paintEditBoxText(editBox: cc.EditBox): void {
        if (!editBox || !editBox.node || !editBox.node.isValid) {
            return;
        }

        editBox.fontColor = this.inputTextColor;
        editBox.placeholderFontColor = this.inputPlaceholderColor;

        if (editBox.textLabel) {
            editBox.textLabel.node.color = this.inputTextColor;
            editBox.textLabel.fontSize = editBox.fontSize;
            editBox.textLabel.lineHeight = editBox.node.height;
            editBox.textLabel.horizontalAlign = cc.Label.HorizontalAlign.LEFT;
            editBox.textLabel.node.setAnchorPoint(0, 0.5);
            editBox.textLabel.node.position = cc.v2(-editBox.node.width * 0.5 + this.inputHorizontalPadding, 0);
            editBox.textLabel.node.setContentSize(editBox.node.width - this.inputHorizontalPadding * 2, editBox.node.height);
        }

        if (editBox.placeholderLabel) {
            editBox.placeholderLabel.node.color = this.inputPlaceholderColor;
            editBox.placeholderLabel.fontSize = editBox.placeholderFontSize;
            editBox.placeholderLabel.lineHeight = editBox.node.height;
            editBox.placeholderLabel.horizontalAlign = cc.Label.HorizontalAlign.LEFT;
            editBox.placeholderLabel.node.setAnchorPoint(0, 0.5);
            editBox.placeholderLabel.node.position = cc.v2(-editBox.node.width * 0.5 + this.inputHorizontalPadding, 0);
            editBox.placeholderLabel.node.setContentSize(editBox.node.width - this.inputHorizontalPadding * 2, editBox.node.height);
        }

        this.paintChildLabels(editBox.node, this.inputTextColor, this.inputPlaceholderColor);
        this.updateCustomPlaceholder(editBox);

        var editBoxAny = editBox as any;
        var impl = editBoxAny._impl;
        if (!impl) {
            return;
        }

        var input = impl._edTxt || impl._input || impl._inputEl || impl._textInput;
        this.paintDomInput(input);
    }

    private paintChildLabels(root: cc.Node, textColor: cc.Color, placeholderColor: cc.Color): void {
        var labels = root.getComponentsInChildren(cc.Label);
        for (var i = 0; i < labels.length; i++) {
            var label = labels[i];
            var name = label.node.name.toLowerCase();
            label.node.color = name.indexOf("placeholder") !== -1 ? placeholderColor : textColor;
        }
    }

    private paintDomInput(input: any): void {
        if (!input || !input.style) {
            return;
        }

        input.style.color = "rgb(24, 28, 32)";
        input.style.webkitTextFillColor = "rgb(24, 28, 32)";
        input.style.fontSize = this.inputFontSize + "px";
        input.style.lineHeight = "58px";
        input.style.height = "58px";
        input.style.textAlign = "left";
        input.style.paddingLeft = this.inputHorizontalPadding + "px";
        input.style.paddingRight = this.inputHorizontalPadding + "px";
        input.style.boxSizing = "border-box";
        input.style.overflow = "hidden";
        input.style.textShadow = "none";
        input.style.opacity = "1";
    }

    private createCustomPlaceholder(editBox: cc.EditBox, placeholder: string): void {
        var placeholderNode = new cc.Node("CustomPlaceholder");
        placeholderNode.parent = editBox.node;
        placeholderNode.setAnchorPoint(0, 0.5);
        placeholderNode.position = cc.v2(-editBox.node.width * 0.5 + this.inputHorizontalPadding, 0);
        placeholderNode.setContentSize(editBox.node.width - this.inputHorizontalPadding * 2, editBox.node.height);
        placeholderNode.color = this.inputPlaceholderColor;

        var label = placeholderNode.addComponent(cc.Label);
        label.string = placeholder;
        label.fontSize = this.inputFontSize;
        label.lineHeight = editBox.node.height;
        label.overflow = cc.Label.Overflow.CLAMP;
        label.horizontalAlign = cc.Label.HorizontalAlign.LEFT;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;

        var editBoxAny = editBox as any;
        editBoxAny.__customPlaceholderNode = placeholderNode;
    }

    private bindEditBoxPlaceholderEvents(editBox: cc.EditBox): void {
        editBox.node.on("editing-did-began", () => {
            this.updateCustomPlaceholder(editBox);
        }, this);
        editBox.node.on("text-changed", () => {
            this.updateCustomPlaceholder(editBox);
        }, this);
        editBox.node.on("editing-did-ended", () => {
            this.updateCustomPlaceholder(editBox);
        }, this);
    }

    private updateCustomPlaceholder(editBox: cc.EditBox): void {
        if (!editBox) {
            return;
        }

        var editBoxAny = editBox as any;
        var placeholderNode = editBoxAny.__customPlaceholderNode as cc.Node;
        if (!placeholderNode || !placeholderNode.isValid) {
            return;
        }

        placeholderNode.active = !editBox.string || editBox.string.length === 0;
    }

    private createInputBackground(node: cc.Node): void {
        var graphics = node.addComponent(cc.Graphics);
        graphics.fillColor = cc.color(248, 248, 248, 255);
        graphics.rect(-node.width * 0.5, -node.height * 0.5, node.width, node.height);
        graphics.fill();
        graphics.strokeColor = cc.Color.BLACK;
        graphics.lineWidth = 4;
        graphics.rect(-node.width * 0.5, -node.height * 0.5, node.width, node.height);
        graphics.stroke();
    }

    private createButton(text: string, position: cc.Vec2, parent: cc.Node): cc.Button {
        var node = new cc.Node(text + "Button");
        node.parent = parent;
        node.position = position;
        node.setContentSize(118, 36);

        this.createPanelBackground(node, cc.color(92, 118, 136, 255));

        var button = node.addComponent(cc.Button);
        button.transition = cc.Button.Transition.COLOR;
        button.normalColor = cc.color(92, 118, 136);
        button.pressedColor = cc.color(72, 96, 112);
        button.hoverColor = cc.color(106, 135, 154);

        this.createText(text, 18, cc.Vec2.ZERO, node, cc.Color.WHITE);
        return button;
    }

    private createText(text: string, fontSize: number, position: cc.Vec2, parent: cc.Node, color: cc.Color): cc.Label {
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
        return label;
    }

    private onAuthStateChanged(user: FirebaseUserProfile): void {
        this.updateMainMenuForUser(user);

        var isLoggedIn = !!user;

        if (this.loginPanel) {
            this.loginPanel.active = !isLoggedIn;
        }

        if (this.loggedInPanel) {
            this.loggedInPanel.active = isLoggedIn;
        }

        if (this.userLabel) {
            this.userLabel.string = user ? ("Logged in as " + user.displayName) : "Not logged in";
        }

        if (user && this.authPanelRoot) {
            this.authPanelRoot.active = false;
        }
    }

    private updateMainMenuForUser(user: FirebaseUserProfile): void {
        var isLoggedIn = !!user;

        if (this.playButtonNode) {
            this.playButtonNode.active = true;
        }

        if (this.logoutButtonNode) {
            this.logoutButtonNode.active = isLoggedIn;
        }

        if (this.signedInLabel) {
            this.signedInLabel.string = user ? ("SIGNED IN AS " + user.displayName) : "SIGN IN TO SAVE YOUR PROGRESS";
        }
    }

    private openAuthPanel(mode: AuthPanelMode): void {
        this.currentAuthMode = mode;

        if (this.authPanelRoot) {
            this.authPanelRoot.active = true;
        }

        if (this.authTitleLabel) {
            this.authTitleLabel.string = mode;
        }

        if (this.displayNameEditBoxNode) {
            this.displayNameEditBoxNode.active = mode === AuthPanelMode.SignUp;
        }

        if (this.passwordEditBox) {
            this.passwordEditBox.node.y = mode === AuthPanelMode.SignUp ? -62 : -8;
        }

        this.clearAuthFields();
        this.refreshAuthInputTextColors();
        this.setStatus(mode === AuthPanelMode.SignUp ? "CREATE A NEW ACCOUNT" : "WELCOME BACK");
    }

    private closeAuthPanel(): void {
        if (this.authPanelRoot) {
            this.authPanelRoot.active = false;
        }
    }

    private onAuthEnterClicked(): void {
        if (this.currentAuthMode === AuthPanelMode.SignUp) {
            this.onSignUpClicked();
            return;
        }

        this.onLoginClicked();
    }

    private clearAuthFields(): void {
        if (this.emailEditBox) {
            this.emailEditBox.string = "";
            this.updateCustomPlaceholder(this.emailEditBox);
        }
        if (this.passwordEditBox) {
            this.passwordEditBox.string = "";
            this.updateCustomPlaceholder(this.passwordEditBox);
        }
        if (this.displayNameEditBox) {
            this.displayNameEditBox.string = "";
            this.updateCustomPlaceholder(this.displayNameEditBox);
        }
    }

    private refreshAuthInputTextColors(): void {
        var editBoxes = [this.emailEditBox, this.displayNameEditBox, this.passwordEditBox];
        for (var i = 0; i < editBoxes.length; i++) {
            this.applyEditBoxTextColors(editBoxes[i]);
            this.updateCustomPlaceholder(editBoxes[i]);
        }
    }

    private ensureFirebaseReady(): boolean {
        if (this.isFirebaseReady) {
            return true;
        }

        this.setStatus("Firebase is not ready. Check config and console.");
        return false;
    }

    private validateAuthInput(email: string, password: string, requireDisplayName: boolean): boolean {
        if (!email || email.indexOf("@") === -1) {
            this.setStatus("Enter a valid email.");
            return false;
        }

        if (!password || password.length < 6) {
            this.setStatus("Password must be at least 6 chars.");
            return false;
        }

        if (requireDisplayName && !this.getEditBoxText(this.displayNameEditBox)) {
            this.setStatus("Enter a display name.");
            return false;
        }

        return true;
    }

    private getEditBoxText(editBox: cc.EditBox): string {
        return editBox && editBox.string ? editBox.string.trim() : "";
    }

    private setStatus(message: string): void {
        if (this.statusLabel) {
            this.statusLabel.string = message;
        }

        cc.log("[Firebase] " + message);
    }

    private getReadableFirebaseError(error: any): string {
        if (!error) {
            return "Firebase error";
        }

        var code = error.code || "";
        if (code === "auth/email-already-in-use") {
            return "Email already in use.";
        }
        if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential") {
            return "Invalid email or password.";
        }
        if (code === "auth/weak-password") {
            return "Password is too weak.";
        }

        return error.message || code || "Firebase error";
    }
}
