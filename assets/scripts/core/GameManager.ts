import AudioManager from "../audio/AudioManager";
import FirebaseService from "../firebase/FirebaseService";
import EventBus, { GameEvent } from "./EventBus";
import GameConfig, { GameState, LevelId, LevelConfig } from "./GameConfig";

const { ccclass, property } = cc._decorator;

@ccclass
export default class GameManager extends cc.Component {
    public static instance: GameManager = null;

    @property
    public startMenuSceneName: string = GameConfig.START_MENU_SCENE;

    @property
    public levelSelectSceneName: string = GameConfig.LEVEL_SELECT_SCENE;

    @property
    public gameOverSceneName: string = GameConfig.GAME_OVER_SCENE;

    @property
    public autoPlayBgmInGame: boolean = true;

    @property
    public targetFrameRate: number = GameConfig.TARGET_FRAME_RATE;

    @property({ range: [0.25, 1.5, 0.05] })
    public gameSpeed: number = GameConfig.GAME_SPEED;

    private state: GameState = GameState.Menu;
    private currentLevel: LevelConfig = GameConfig.getLevel(LevelId.WorldOneOne);
    private life: number = GameConfig.INITIAL_LIFE;
    private score: number = GameConfig.INITIAL_SCORE;
    private timeRemaining: number = GameConfig.DEFAULT_TIME_LIMIT;
    private timerRunning: boolean = false;

    protected onLoad(): void {
        if (GameManager.instance && GameManager.instance !== this) {
            this.node.destroy();
            return;
        }

        GameManager.instance = this;
        cc.game.addPersistRootNode(this.node);
        GameConfig.applyRuntimeTiming(this.targetFrameRate, this.gameSpeed);
        cc.director.getPhysicsManager().enabled = true;
        cc.director.getPhysicsManager().gravity = GameConfig.GRAVITY;

        // cc.director.getPhysicsManager().debugDrawFlags = 
        // cc.PhysicsManager.DrawBits.e_aabbBit | 
        // cc.PhysicsManager.DrawBits.e_shapeBit;
    }

    protected update(dt: number): void {
        if (!this.timerRunning || this.state !== GameState.Playing) {
            return;
        }

        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        EventBus.emit(GameEvent.TimerChanged, Math.ceil(this.timeRemaining));

        if (this.timeRemaining <= 0) {
            this.loseLife();
        }
    }

    public openStartMenu(): void {
        cc.director.resume();
        this.setState(GameState.Menu);
        this.timerRunning = false;
        this.loadScene(this.startMenuSceneName);
    }

    public openLevelSelect(): void {
        cc.director.resume();
        this.setState(GameState.LevelSelect);
        this.timerRunning = false;
        this.loadScene(this.levelSelectSceneName);
    }

    public startGame(levelId: string = LevelId.WorldOneOne): void {
        this.currentLevel = GameConfig.getLevel(levelId);
        this.life = GameConfig.INITIAL_LIFE;
        this.score = GameConfig.INITIAL_SCORE;
        this.timeRemaining = this.currentLevel.timeLimit;
        this.emitStats();

        this.loadScene(this.currentLevel.sceneName, () => {
            this.beginPlaying();
        });
    }

    public restartLevel(): void {
        cc.director.resume();
        this.timeRemaining = this.currentLevel.timeLimit;
        this.emitStats();

        this.loadScene(this.currentLevel.sceneName, () => {
            this.beginPlaying();
        });
    }

    public retryCurrentLevel(): void {
        cc.director.resume();
        this.life = GameConfig.INITIAL_LIFE;
        this.score = GameConfig.INITIAL_SCORE;
        this.timeRemaining = this.currentLevel.timeLimit;
        this.emitStats();

        this.loadScene(this.currentLevel.sceneName, () => {
            this.beginPlaying();
        });
    }

    public beginPlaying(): void {
        cc.director.resume();
        this.setState(GameState.Playing);
        this.timerRunning = true;
        this.emitStats();

        if (this.autoPlayBgmInGame && AudioManager.instance) {
            AudioManager.instance.playDefaultBgm(true);
        }
    }

    public pauseGame(): void {
        if (this.state !== GameState.Playing) {
            return;
        }

        this.setState(GameState.Paused);
        this.timerRunning = false;
        cc.director.pause();
    }

    public resumeGame(): void {
        if (this.state !== GameState.Paused) {
            return;
        }

        cc.director.resume();
        this.setState(GameState.Playing);
        this.timerRunning = true;
    }

    public togglePause(): void {
        if (this.state === GameState.Playing) {
            this.pauseGame();
            return;
        }

        if (this.state === GameState.Paused) {
            this.resumeGame();
        }
    }

    public addScore(value: number): void {
        if (value <= 0) {
            return;
        }

        this.score += value;
        EventBus.emit(GameEvent.ScoreChanged, this.score);
    }

    public loseLife(): void {
        if (this.state === GameState.GameOver || this.state === GameState.LevelClear) {
            return;
        }

        this.life = Math.max(0, this.life - 1);
        EventBus.emit(GameEvent.LifeChanged, this.life);

        if (AudioManager.instance) {
            AudioManager.instance.playLoseLife();
        }

        if (this.life <= 0) {
            this.gameOver();
            return;
        }

        this.timeRemaining = this.currentLevel.timeLimit;
        EventBus.emit(GameEvent.PlayerDied, this.life);
        EventBus.emit(GameEvent.TimerChanged, Math.ceil(this.timeRemaining));
    }

    public levelClear(): void {
        if (this.state !== GameState.Playing) {
            return;
        }

        this.addScore(GameConfig.SCORE_LEVEL_CLEAR);
        this.timerRunning = false;
        this.setState(GameState.LevelClear);
        EventBus.emit(GameEvent.LevelClear, this.score);
        this.saveLevelClearProgress();

        if (AudioManager.instance) {
            AudioManager.instance.playLevelClear();
        }
    }

    public gameOver(): void {
        cc.director.resume();
        this.timerRunning = false;
        this.setState(GameState.GameOver);

        if (AudioManager.instance) {
            AudioManager.instance.playGameOver();
        }

        this.scheduleOnce(() => {
            this.loadScene(this.gameOverSceneName);
        }, 0);
    }

    public getState(): GameState {
        return this.state;
    }

    public getCurrentLevel(): LevelConfig {
        return this.currentLevel;
    }

    public getLife(): number {
        return this.life;
    }

    public getScore(): number {
        return this.score;
    }

    public getTimeRemaining(): number {
        return Math.ceil(this.timeRemaining);
    }

    private setState(nextState: GameState): void {
        if (this.state === nextState) {
            return;
        }

        this.state = nextState;
        EventBus.emit(GameEvent.GameStateChanged, this.state);
    }

    private emitStats(): void {
        EventBus.emit(GameEvent.ScoreChanged, this.score);
        EventBus.emit(GameEvent.LifeChanged, this.life);
        EventBus.emit(GameEvent.TimerChanged, Math.ceil(this.timeRemaining));
    }

    private saveLevelClearProgress(): void {
        var levelId = this.currentLevel ? this.currentLevel.id : LevelId.WorldOneOne;
        var nextLevelId = GameConfig.getNextLevelId(levelId);
        var finalScore = this.score;

        FirebaseService.markLevelCompleted(levelId, nextLevelId, finalScore)
            .then(() => FirebaseService.submitLeaderboardScore(levelId, finalScore))
            .catch((error) => {
                cc.warn("[GameManager] Failed to save level clear progress.", error);
            });
    }

    private loadScene(sceneName: string, onLoaded?: Function): void {
        if (!sceneName) {
            cc.error("[GameManager] Missing scene name.");
            return;
        }

        cc.director.loadScene(sceneName, () => {
            if (onLoaded) {
                onLoaded();
            }
        });
    }
}
