import {t20} from './sistema.js';
import * as classic from './campos-trpg.js';
import * as modern from './campos-t20.js';

export const {layout,columnsFor,prepare,fieldMatch,fieldSort,labels,ranges,searches,sizes}=t20?modern:classic;
