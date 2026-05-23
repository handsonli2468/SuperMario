import { PlayerForm, PlayerMoveState } from "./PlayerState";

const { ccclass, property } = cc._decorator;

@ccclass
export default class PlayerAnimator extends cc.Component {
    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.SpriteFrame)
    public smallIdleFrame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public smallJumpFrame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public smallDeadFrame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public bigIdleFrame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public bigJumpFrame: cc.SpriteFrame = null;

    @property(cc.Animation)
    public animation: cc.Animation = null;

    @property
    public smallWalkAnimationName: string = "small_walk";

    @property
    public bigWalkAnimationName: string = "big_walk";

    private currentState: PlayerMoveState = PlayerMoveState.Idle;
    private currentForm: PlayerForm = PlayerForm.Small;
    private currentAnimationName: string = "";

    protected onLoad(): void {
        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }

        if (!this.animation) {
            this.animation = this.getComponent(cc.Animation);
        }

        this.play(PlayerMoveState.Idle, PlayerForm.Small, 1);
    }

    public play(state: PlayerMoveState, form: PlayerForm, direction: number): void {
        this.currentState = state;
        this.currentForm = form;
        this.node.scaleX = direction < 0 ? -Math.abs(this.node.scaleX || 1) : Math.abs(this.node.scaleX || 1);

        if (state === PlayerMoveState.Run) {
            this.playWalkAnimation(form);
            return;
        }

        this.stopAnimation();
        this.setStaticFrame(state, form);
    }

    public playHurtBlink(duration: number): void {
        this.node.stopAllActions();
        var blink = cc.blink(duration, Math.max(1, Math.floor(duration * 8)));
        var show = cc.show();
        this.node.runAction(cc.sequence(blink, show));
    }

    public getState(): PlayerMoveState {
        return this.currentState;
    }

    public getForm(): PlayerForm {
        return this.currentForm;
    }

    private playWalkAnimation(form: PlayerForm): void {
        var animationName = form === PlayerForm.Big ? this.bigWalkAnimationName : this.smallWalkAnimationName;
        if (!this.animation || !animationName) {
            this.setStaticFrame(PlayerMoveState.Idle, form);
            return;
        }

        if (this.currentAnimationName === animationName) {
            return;
        }

        this.currentAnimationName = animationName;
        this.animation.play(animationName);
    }

    private stopAnimation(): void {
        if (this.animation && this.currentAnimationName) {
            this.animation.stop(this.currentAnimationName);
        }

        this.currentAnimationName = "";
    }

    private setStaticFrame(state: PlayerMoveState, form: PlayerForm): void {
        if (!this.sprite) {
            return;
        }

        var nextFrame: cc.SpriteFrame = null;

        if (state === PlayerMoveState.Dead) {
            nextFrame = this.smallDeadFrame || this.smallIdleFrame;
        } else if (state === PlayerMoveState.Jump || state === PlayerMoveState.Fall) {
            nextFrame = form === PlayerForm.Big ? this.bigJumpFrame : this.smallJumpFrame;
        } else {
            nextFrame = form === PlayerForm.Big ? this.bigIdleFrame : this.smallIdleFrame;
        }

        if (nextFrame) {
            this.sprite.spriteFrame = nextFrame;
        }
    }
}
