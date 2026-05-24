import EnemyBase from "./EnemyBase";
import GameConfig from "../core/GameConfig";

const { ccclass, property } = cc._decorator;

@ccclass
export default class Goomba extends EnemyBase {
    @property
    public goombaMoveSpeed: number = GameConfig.ENEMY_MOVE_SPEED;

    protected onLoad(): void {
        super.onLoad();
        this.moveSpeed = this.goombaMoveSpeed;
    }
}
