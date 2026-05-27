import { PlayerForm, PlayerMoveState } from "./PlayerState";

const { ccclass, property } = cc._decorator;

@ccclass
export default class PlayerAnimator extends cc.Component {
    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.Node)
    public visualNode: cc.Node = null;

    @property([cc.SpriteFrame])
    public smallIdleFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public smallWalkFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public smallJumpFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public smallFallFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public smallDeadFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public bigIdleFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public bigWalkFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public bigJumpFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public bigFallFrames: cc.SpriteFrame[] = [];

    @property
    public idleFrameRate: number = 4;

    @property
    public walkFrameRate: number = 10;

    @property
    public jumpFrameRate: number = 8;

    @property
    public deadFrameRate: number = 6;

    @property
    public powerUpBlinkFrameRate: number = 12;

    @property
    public bigVisualScale: number = 1;

    private currentState: PlayerMoveState = PlayerMoveState.Idle;
    private currentForm: PlayerForm = PlayerForm.Small;
    private sequenceKey: string = "";
    private sequenceFrames: cc.SpriteFrame[] = [];
    private sequenceFrameRate: number = 8;
    private sequenceFrameIndex: number = 0;
    private sequenceTimer: number = 0;
    private sequenceLoop: boolean = true;
    private baseScaleX: number = 1;
    private baseScaleY: number = 1;

    protected onLoad(): void {
        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }

        if (!this.visualNode) {
            this.visualNode = this.sprite ? this.sprite.node : this.node;
        }

        this.baseScaleX = Math.abs(this.visualNode.scaleX || 1);
        this.baseScaleY = Math.abs(this.visualNode.scaleY || 1);
        this.play(PlayerMoveState.Idle, PlayerForm.Small, 1);
    }

    protected update(dt: number): void {
        if (!this.sprite || this.sequenceFrames.length <= 1) {
            return;
        }

        this.sequenceTimer += dt;
        var frameDuration = 1 / Math.max(1, this.sequenceFrameRate);

        while (this.sequenceTimer >= frameDuration) {
            this.sequenceTimer -= frameDuration;

            if (this.sequenceFrameIndex >= this.sequenceFrames.length - 1) {
                if (!this.sequenceLoop) {
                    this.sequenceFrameIndex = this.sequenceFrames.length - 1;
                    break;
                }

                this.sequenceFrameIndex = 0;
            } else {
                this.sequenceFrameIndex++;
            }

            this.sprite.spriteFrame = this.sequenceFrames[this.sequenceFrameIndex];
        }
    }

    public play(state: PlayerMoveState, form: PlayerForm, direction: number): void {
        this.currentState = state;
        this.currentForm = form;
        this.setFacingDirection(direction);

        var nextKey = form + ":" + state;
        if (this.sequenceKey === nextKey && this.sequenceFrames.length > 0) {
            return;
        }

        var frames = this.getFramesForState(state, form);
        if (frames.length > 0) {
            this.playFrameSequence(nextKey, frames, this.getFrameRateForState(state), this.shouldLoopState(state));
            return;
        }

        this.clearFrameSequence();
    }

    public playHurtBlink(duration: number): void {
        this.node.stopAllActions();
        var blink = cc.blink(duration, Math.max(1, Math.floor(duration * 8)));
        var show = cc.show();
        this.node.runAction(cc.sequence(blink, show));
    }

    public playPowerUpTransform(duration: number, onFinished?: Function): void {
        this.playFormTransform(PlayerForm.Small, PlayerForm.Big, duration, onFinished);
    }

    public playPowerDownTransform(duration: number, onFinished?: Function): void {
        this.playFormTransform(PlayerForm.Big, PlayerForm.Small, duration, onFinished);
    }

    private playFormTransform(fromForm: PlayerForm, toForm: PlayerForm, duration: number, onFinished?: Function): void {
        this.clearFrameSequence();
        this.node.stopAllActions();
        this.node.opacity = 255;

        var fromFrame = this.getFirstAvailableFrame(fromForm);
        var toFrame = this.getFirstAvailableFrame(toForm);
        if (!this.sprite || !fromFrame || !toFrame) {
            if (onFinished) {
                onFinished();
            }
            return;
        }

        var blinkCount = Math.max(2, Math.floor(duration * this.powerUpBlinkFrameRate));
        var stepDuration = duration / blinkCount;
        var actions: cc.FiniteTimeAction[] = [];

        for (var i = 0; i < blinkCount; i++) {
            var frame = i % 2 === 0 ? toFrame : fromFrame;
            var form = i % 2 === 0 ? toForm : fromForm;
            actions.push(this.createSetFrameAction(frame, form));
            actions.push(cc.delayTime(stepDuration));
        }

        actions.push(cc.callFunc(() => {
            this.sprite.spriteFrame = toFrame;
            this.applyVisualScale(toForm);
            if (onFinished) {
                onFinished();
            }
        }));

        this.node.runAction(cc.sequence(actions));
    }

    private createSetFrameAction(frame: cc.SpriteFrame, form: PlayerForm): cc.FiniteTimeAction {
        return cc.callFunc(() => {
            if (this.sprite) {
                this.sprite.spriteFrame = frame;
            }
            this.applyVisualScale(form);
        });
    }

    public getState(): PlayerMoveState {
        return this.currentState;
    }

    public getForm(): PlayerForm {
        return this.currentForm;
    }

    private playFrameSequence(key: string, frames: cc.SpriteFrame[], frameRate: number, loop: boolean): void {
        this.sequenceKey = key;
        this.sequenceFrames = frames;
        this.sequenceFrameRate = frameRate;
        this.sequenceLoop = loop;
        this.sequenceFrameIndex = 0;
        this.sequenceTimer = 0;

        if (this.sprite && this.sequenceFrames.length > 0) {
            this.sprite.spriteFrame = this.sequenceFrames[0];
        }
    }

    private clearFrameSequence(): void {
        this.sequenceKey = "";
        this.sequenceFrames = [];
        this.sequenceFrameIndex = 0;
        this.sequenceTimer = 0;
    }

    private getFirstAvailableFrame(form: PlayerForm): cc.SpriteFrame {
        var isBig = form === PlayerForm.Big;
        var frameGroups = isBig
            ? [this.bigIdleFrames, this.bigWalkFrames, this.bigJumpFrames, this.bigFallFrames]
            : [this.smallIdleFrames, this.smallWalkFrames, this.smallJumpFrames, this.smallFallFrames];

        for (var i = 0; i < frameGroups.length; i++) {
            if (frameGroups[i] && frameGroups[i].length > 0) {
                return frameGroups[i][0];
            }
        }

        return null;
    }

    private getFramesForState(state: PlayerMoveState, form: PlayerForm): cc.SpriteFrame[] {
        var isBig = form === PlayerForm.Big;

        if (state === PlayerMoveState.Run) {
            return isBig ? this.bigWalkFrames : this.smallWalkFrames;
        }

        if (state === PlayerMoveState.Jump) {
            return isBig ? this.bigJumpFrames : this.smallJumpFrames;
        }

        if (state === PlayerMoveState.Fall) {
            return isBig ? this.bigFallFrames : this.smallFallFrames;
        }

        if (state === PlayerMoveState.Dead) {
            return this.smallDeadFrames.length > 0 ? this.smallDeadFrames : this.smallIdleFrames;
        }

        return isBig ? this.bigIdleFrames : this.smallIdleFrames;
    }

    private getFrameRateForState(state: PlayerMoveState): number {
        if (state === PlayerMoveState.Run) {
            return this.walkFrameRate;
        }

        if (state === PlayerMoveState.Jump || state === PlayerMoveState.Fall) {
            return this.jumpFrameRate;
        }

        if (state === PlayerMoveState.Dead) {
            return this.deadFrameRate;
        }

        return this.idleFrameRate;
    }

    private shouldLoopState(state: PlayerMoveState): boolean {
        return state === PlayerMoveState.Idle || state === PlayerMoveState.Run;
    }

    private setFacingDirection(direction: number): void {
        if (!this.visualNode) {
            return;
        }

        var scale = this.currentState === PlayerMoveState.Dead ? 1 : this.getVisualScaleForForm(this.currentForm);
        this.visualNode.scaleX = (direction < 0 ? -this.baseScaleX : this.baseScaleX) * scale;
        this.visualNode.scaleY = this.baseScaleY * scale;
    }

    private applyVisualScale(form: PlayerForm): void {
        if (!this.visualNode) {
            return;
        }

        var direction = this.visualNode.scaleX < 0 ? -1 : 1;
        var scale = this.getVisualScaleForForm(form);
        this.visualNode.scaleX = direction < 0 ? -this.baseScaleX * scale : this.baseScaleX * scale;
        this.visualNode.scaleY = this.baseScaleY * scale;
    }

    private getVisualScaleForForm(form: PlayerForm): number {
        return form === PlayerForm.Big ? this.bigVisualScale : 1;
    }
}
