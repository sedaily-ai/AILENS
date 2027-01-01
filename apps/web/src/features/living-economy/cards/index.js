import { me, KEY } from './contract.js';
import { mount, attach } from './mount.js';
import { land, yenHome } from './landing.js';

import './LensCard.js';
window.MyLensCard ??= { contract: KEY, mount, attach, land, yenHome };
window.MyLensCard.attach(me);
