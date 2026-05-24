const { ccclass, property } = cc._decorator;

@ccclass
export default class AudioManager extends cc.Component {
    public static instance: AudioManager = null;

    @property({ type: cc.AudioClip })
    public defaultBgm: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public jumpSfx: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public stompSfx: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public coinSfx: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public powerUpSfx: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public powerUpAppearSfx: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public loseLifeSfx: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public gameOverSfx: cc.AudioClip = null;

    @property({ type: cc.AudioClip })
    public levelClearSfx: cc.AudioClip = null;

    @property({ range: [0, 1, 0.05] })
    public bgmVolume: number = 0.7;

    @property({ range: [0, 1, 0.05] })
    public sfxVolume: number = 1;

    private bgmAudioId: number = -1;

    protected onLoad(): void {
        if (AudioManager.instance && AudioManager.instance !== this) {
            this.node.destroy();
            return;
        }

        AudioManager.instance = this;
        cc.game.addPersistRootNode(this.node);
    }

    public playDefaultBgm(loop: boolean = true): void {
        this.playBgm(this.defaultBgm, loop);
    }

    public playBgm(clip: cc.AudioClip, loop: boolean = true): void {
        if (!clip) {
            cc.warn("[AudioManager] Missing BGM clip.");
            return;
        }

        this.stopBgm();
        this.bgmAudioId = cc.audioEngine.play(clip, loop, this.bgmVolume);
    }

    public stopBgm(): void {
        if (this.bgmAudioId !== -1) {
            cc.audioEngine.stop(this.bgmAudioId);
            this.bgmAudioId = -1;
        }
    }

    public playSfx(clip: cc.AudioClip): number {
        if (!clip) {
            cc.warn("[AudioManager] Missing SFX clip.");
            return -1;
        }

        return cc.audioEngine.play(clip, false, this.sfxVolume);
    }

    public playJump(): void {
        this.playSfx(this.jumpSfx);
    }

    public playStomp(): void {
        this.playSfx(this.stompSfx);
    }

    public playCoin(): void {
        this.playSfx(this.coinSfx);
    }

    public playPowerUp(): void {
        this.playSfx(this.powerUpSfx);
    }

    public playPowerUpAppear(): void {
        this.playSfx(this.powerUpAppearSfx);
    }

    public playLoseLife(): void {
        this.playSfx(this.loseLifeSfx);
    }

    public playGameOver(): void {
        this.stopBgm();
        this.playSfx(this.gameOverSfx);
    }

    public playLevelClear(): void {
        this.stopBgm();
        this.playSfx(this.levelClearSfx);
    }

    public stopAll(): void {
        cc.audioEngine.stopAll();
        this.bgmAudioId = -1;
    }
}
