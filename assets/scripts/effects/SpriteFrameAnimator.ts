const { ccclass, property } = cc._decorator;

@ccclass
export default class SpriteFrameAnimator extends cc.Component {
    @property(cc.Sprite)
    public sprite: cc.Sprite = null;

    @property([cc.SpriteFrame])
    public frames: cc.SpriteFrame[] = [];

    @property
    public frameRate: number = 8;

    @property
    public loop: boolean = true;

    @property
    public playOnLoad: boolean = true;

    private frameIndex: number = 0;
    private elapsed: number = 0;
    private isPlaying: boolean = false;

    protected onLoad(): void {
        if (!this.sprite) {
            this.sprite = this.getComponent(cc.Sprite);
        }

        if (this.playOnLoad) {
            this.play(true);
        }
    }

    protected update(dt: number): void {
        if (!this.isPlaying || !this.sprite || this.frames.length === 0 || this.frameRate <= 0) {
            return;
        }

        this.elapsed += dt;
        var secondsPerFrame = 1 / this.frameRate;

        while (this.elapsed >= secondsPerFrame) {
            this.elapsed -= secondsPerFrame;
            this.advanceFrame();
        }
    }

    public play(reset: boolean = false): void {
        if (reset) {
            this.frameIndex = 0;
            this.elapsed = 0;
            this.applyFrame();
        }

        this.isPlaying = true;
    }

    public stop(): void {
        this.isPlaying = false;
    }

    public setFrames(frames: cc.SpriteFrame[], frameRate?: number, loop?: boolean): void {
        this.frames = frames || [];

        if (frameRate !== undefined) {
            this.frameRate = frameRate;
        }

        if (loop !== undefined) {
            this.loop = loop;
        }

        this.frameIndex = 0;
        this.elapsed = 0;
        this.applyFrame();
    }

    private advanceFrame(): void {
        this.frameIndex++;

        if (this.frameIndex >= this.frames.length) {
            if (this.loop) {
                this.frameIndex = 0;
            } else {
                this.frameIndex = this.frames.length - 1;
                this.isPlaying = false;
            }
        }

        this.applyFrame();
    }

    private applyFrame(): void {
        if (this.sprite && this.frames.length > 0) {
            this.sprite.spriteFrame = this.frames[this.frameIndex];
        }
    }
}
