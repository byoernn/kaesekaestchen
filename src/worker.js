// Worker von Käsekästchen auf Cloudflare: API des Kerns unter /api/v1/, alles andere aus den statischen Dateien.
import plugin from './plugin/index.js';
import { createGameRoom, createGameWorker, Gate } from 'truegames-core/server';

export class GameRoom extends createGameRoom(plugin) {}
export { Gate };
export default createGameWorker({ plugin, salt: 'kaesekaestchen' });
