export enum GameState {
    Menu = "menu",
    LevelSelect = "level-select",
    Playing = "playing",
    Paused = "paused",
    GameOver = "game-over",
    LevelClear = "level-clear",
}

export enum LevelId {
    WorldOneOne = "world_1_1",
    WorldOneTwo = "world_1_2",
}

export interface LevelConfig {
    id: LevelId;
    displayName: string;
    sceneName: string;
    timeLimit: number;
    mapWidth: number;
    spawnPosition: cc.Vec2;
}

export default class GameConfig {
    public static readonly START_MENU_SCENE = "StartMenu";
    public static readonly LEVEL_SELECT_SCENE = "LevelSelect";
    public static readonly GAME_SCENE = "Game";
    public static readonly GAME_OVER_SCENE = "GameOver";

    public static readonly INITIAL_LIFE = 3;
    public static readonly INITIAL_SCORE = 0;
    public static readonly DEFAULT_TIME_LIMIT = 300;

    public static readonly TARGET_FRAME_RATE = 60;
    public static readonly GAME_SPEED = 1.0;
    public static readonly GRAVITY = cc.v2(0, -1200);

    public static readonly PLAYER_MOVE_SPEED = 200;
    public static readonly PLAYER_JUMP_SPEED = 560;
    public static readonly PLAYER_INVINCIBLE_SECONDS = 1.5;
    public static readonly PLAYER_RESPAWN_DELAY = 1;

    public static readonly ENEMY_MOVE_SPEED = 80;
    public static readonly MUSHROOM_MOVE_SPEED = 100;
    public static readonly DEATH_Y = -360;

    public static readonly SCORE_STOMP_ENEMY = 100;
    public static readonly SCORE_COLLECT_COIN = 100;
    public static readonly SCORE_POWER_UP = 1000;
    public static readonly SCORE_LEVEL_CLEAR = 5000;

    public static readonly GROUP_PLAYER = "player";
    public static readonly GROUP_GROUND = "ground";
    public static readonly GROUP_ENEMY = "enemy";
    public static readonly GROUP_BLOCK = "block";
    public static readonly GROUP_ITEM = "item";
    public static readonly GROUP_SENSOR = "sensor";

    public static readonly LEVELS: LevelConfig[] = [
        {
            id: LevelId.WorldOneOne,
            displayName: "World 1-1",
            sceneName: GameConfig.GAME_SCENE,
            timeLimit: GameConfig.DEFAULT_TIME_LIMIT,
            mapWidth: 4200,
            spawnPosition: cc.v2(120, 120),
        },
        {
            id: LevelId.WorldOneTwo,
            displayName: "World 1-2",
            sceneName: GameConfig.GAME_SCENE,
            timeLimit: GameConfig.DEFAULT_TIME_LIMIT,
            mapWidth: 4200,
            spawnPosition: cc.v2(120, 120),
        },
    ];

    public static getNextLevelId(levelId: LevelId | string): LevelId {
        for (var i = 0; i < GameConfig.LEVELS.length - 1; i++) {
            if (GameConfig.LEVELS[i].id === levelId) {
                return GameConfig.LEVELS[i + 1].id;
            }
        }

        return null;
    }

    public static getLevel(levelId: LevelId | string): LevelConfig {
        for (var i = 0; i < GameConfig.LEVELS.length; i++) {
            if (GameConfig.LEVELS[i].id === levelId) {
                return GameConfig.LEVELS[i];
            }
        }

        return GameConfig.LEVELS[0];
    }

    public static applyRuntimeTiming(targetFrameRate: number = GameConfig.TARGET_FRAME_RATE, gameSpeed: number = GameConfig.GAME_SPEED): void {
        cc.game.setFrameRate(targetFrameRate);
        cc.director.getScheduler().setTimeScale(gameSpeed);

        var physicsManager = cc.director.getPhysicsManager();
        if (physicsManager) {
            (physicsManager as any).enabledAccumulator = true;
        }

        if ((cc as any).PhysicsManager) {
            (cc.PhysicsManager as any).FIXED_TIME_STEP = 1 / targetFrameRate;
        }
    }
}
