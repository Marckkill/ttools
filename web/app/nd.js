import {t20} from './sistema.js';
import * as classic from './nd-trpg.js';
import * as modern from './nd-t20.js';

export const {parseND,formatND,challenge,rewards,formations,tune}=t20?modern:classic;
