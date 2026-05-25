const { ccclass, property } = cc._decorator;

@ccclass
export default class EnemyAnimator extends cc.Component {
    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property(cc.Node)
    public visualNode: cc.Node = null;

    @property(cc.SpriteFrame)
    public idleFrame: cc.SpriteFrame = null;

    @property(cc.SpriteFrame)
    public deadFrame: cc.SpriteFrame = null;

    @property([cc.SpriteFrame])
    public walkFrames: cc.SpriteFrame[] = [];

    @property([cc.SpriteFrame])
    public deadFrames: cc.SpriteFrame[] = [];

    @property
    public walkFrameRate: number = 6;

    @property
    public deadFrameRate: number = 8;

    @property
    public mirrorSingleWalkFrame: boolean = true;

    @property
    public mirrorFrameRate: number = 6;

    @property(cc.Animation)
    public animation: cc.Animation = null;

    @property
    public walkAnimationName: string = "goomba_walk";

    private isWalking: boolean = false;
    private frames: cc.SpriteFrame[] = [];
    private frameRate: number = 6;
    private frameIndex: number = 0;
    private frameTimer: number = 0;
    private loop: boolean = true;
    private facingDirection: number = 1;
    private baseScaleX: number = 1;
    private mirrorSign: number = 1;
    private mirrorTimer: number = 0;
    private mirrorEnabled: boolean = false;

    protected onLoad(): void {
        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }

        if (!this.visualNode) {
            this.visualNode = this.sprite ? this.sprite.node : this.node;
        }

        this.baseScaleX = Math.abs(this.visualNode.scaleX || 1);

        if (!this.animation) {
            this.animation = this.getComponent(cc.Animation);
        }

        this.playWalk();
    }

    protected update(dt: number): void {
        this.updateMirror(dt);

        if (!this.sprite || this.frames.length <= 1) {
            return;
        }

        this.frameTimer += dt;
        var frameDuration = 1 / Math.max(1, this.frameRate);

        while (this.frameTimer >= frameDuration) {
            this.frameTimer -= frameDuration;

            if (this.frameIndex >= this.frames.length - 1) {
                if (!this.loop) {
                    this.frameIndex = this.frames.length - 1;
                    break;
                }

                this.frameIndex = 0;
            } else {
                this.frameIndex++;
            }

            this.sprite.spriteFrame = this.frames[this.frameIndex];
        }
    }

    public setFacingDirection(direction: number): void {
        this.facingDirection = direction < 0 ? -1 : 1;
        this.applyVisualScale();
    }

    public playWalk(): void {
        if (this.isWalking) {
            return;
        }

        this.isWalking = true;

        if (this.walkFrames.length > 1) {
            this.mirrorEnabled = false;
            this.playFrameSequence(this.walkFrames, this.walkFrameRate, true);
            return;
        }

        if (this.walkFrames.length === 1) {
            this.clearFrameSequence();
            this.setSpriteFrame(this.walkFrames[0]);
            this.mirrorEnabled = this.mirrorSingleWalkFrame;
            return;
        }

        if (this.animation && this.walkAnimationName) {
            this.mirrorEnabled = false;
            this.animation.play(this.walkAnimationName);
            return;
        }

        this.mirrorEnabled = this.mirrorSingleWalkFrame;
        if (this.sprite && this.idleFrame) {
            this.sprite.spriteFrame = this.idleFrame;
        }
    }

    public playDead(): void {
        this.isWalking = false;
        this.clearFrameSequence();
        this.mirrorEnabled = false;
        this.mirrorSign = 1;
        this.applyVisualScale();

        if (this.animation && this.walkAnimationName) {
            this.animation.stop(this.walkAnimationName);
        }

        if (this.deadFrames.length > 0) {
            this.playFrameSequence(this.deadFrames, this.deadFrameRate, false);
            return;
        }

        if (this.sprite && this.deadFrame) {
            this.sprite.spriteFrame = this.deadFrame;
        }
    }

    private playFrameSequence(frames: cc.SpriteFrame[], frameRate: number, loop: boolean): void {
        this.frames = frames;
        this.frameRate = frameRate;
        this.loop = loop;
        this.frameIndex = 0;
        this.frameTimer = 0;

        if (this.sprite && this.frames.length > 0) {
            this.sprite.spriteFrame = this.frames[0];
        }
    }

    private clearFrameSequence(): void {
        this.frames = [];
        this.frameIndex = 0;
        this.frameTimer = 0;
    }

    private updateMirror(dt: number): void {
        if (!this.mirrorEnabled) {
            return;
        }

        this.mirrorTimer += dt;
        var frameDuration = 1 / Math.max(1, this.mirrorFrameRate);

        while (this.mirrorTimer >= frameDuration) {
            this.mirrorTimer -= frameDuration;
            this.mirrorSign *= -1;
            this.applyVisualScale();
        }
    }

    private applyVisualScale(): void {
        if (!this.visualNode) {
            return;
        }

        this.visualNode.scaleX = this.baseScaleX * this.facingDirection * this.mirrorSign;
    }

    private setSpriteFrame(frame: cc.SpriteFrame): void {
        if (this.sprite && frame) {
            this.sprite.spriteFrame = frame;
        }
    }
}
