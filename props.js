import * as T from 'three';
import { piece, merged, rb, cyl } from './art.js';
export const makeRadioProp = () => merged([piece(rb(.34, .2, .1, .02), '#6a4a32', [0, .1, 0]), piece(rb(.13, .13, .02, .01), '#26221d', [-.08, .1, .05]), piece(cyl(.022, .022, .03), '#d9d2bb', [.07, .07, .055], [1.571, 0, 0]), piece(rb(.11, .03, .01, .003), '#ffd98a', [.08, .15, .052]), piece(cyl(.004, .004, .34, 5), '#bbb', [.13, .34, 0], [0, 0, -.35])]);
