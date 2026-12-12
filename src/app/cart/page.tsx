import { CartView } from "./CartView";

/*
 * /cart (G2-122). The bag lives in the visitor's localStorage, so the server
 * cannot know what is in it. It sends the title and the empty bag, which is
 * what most visitors see; this inline script runs before that markup is
 * painted and, when the saved bag has pieces, marks <html data-bag="full">.
 * CartView then shows placeholders instead of the empty bag until it has read
 * the bag, so a full bag is never called empty. Measured on a phone the empty
 * bag went from being painted at hydration (≈3.2 s) to the first paint.
 */
const MARK_FULL_BAG = `(function(){try{var c=JSON.parse(localStorage.getItem('goo-cart')||'[]');if(Array.isArray(c)&&c.length)document.documentElement.setAttribute('data-bag','full');else document.documentElement.removeAttribute('data-bag')}catch(e){}})()`;

export default function CartPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: MARK_FULL_BAG }} />
      <CartView />
    </>
  );
}
