// The animation features framer-motion's `m` components need, in their own
// chunk (G2-155). MotionProvider loads it after the page starts, so the first
// JS of every page carries only the small `m` renderer. domMax, not
// domAnimation: the bottom bar's `layoutId` highlight and the browse filter
// chips' `layout` need its layout projection.
import { domMax } from "framer-motion";

export default domMax;
