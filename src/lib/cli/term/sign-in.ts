// cairn-cms: setup's Cloudflare sign-in screen. It shows a link and a code, waits for the person to approve them in
// the browser, and then checks what they granted. A code that expired or granted too little is replaced on Enter.
// The caller's functions do the signing in, so this screen starts no program.
import { pickFitting, type Size } from './draw.js';
import { isKey } from './keys.js';
import type { Look } from './look.js';
import { animate, drawWork, formatClock } from './motion.js';
import { drawCallout, drawKeys, drawSetting, drawStage } from './rows.js';
import type { Next, Result, Terminal, Work } from './terminal.js';
import { BLANK, MARGIN, type Row } from './text.js';

/** A sign-in that waits for the person to approve it. */
export interface SignInCode {
  /** The page to open. */
  readonly link: string;
  /** What to type there. */
  readonly code: string;
  /** When the code stops working. */
  readonly deadline: Date;
  readonly outcome: Promise<'signed-in' | 'expired'>;
}

/** The work behind the sign-in screen. A rejection from either function rejects the screen. */
export interface SignInOptions<Session> {
  /** Asks for a new code. The signal aborts when the person stops setup or wants another code. */
  start(signal: AbortSignal): Promise<SignInCode>;
  /** Reads the session after an approval, or gives nothing when it can't create API tokens. */
  check(signal: AbortSignal): Promise<Session | undefined>;
}

type SignInState =
  | { readonly phase: 'working'; readonly words: string; readonly elapsed: number }
  | { readonly phase: 'waiting'; readonly signIn: SignInCode; readonly left: number }
  | { readonly phase: 'expired' }
  | { readonly phase: 'refused' }
  | { readonly phase: 'ended' };

/** The name of the switch on Cloudflare's page, in bold wherever it's mentioned. */
const SWITCH = 'API tokens';

/** Shows the sign-in until the person has approved it with permission to create API tokens, or stops. */
export function showSignIn<Session>(
  { look, show }: Terminal,
  { start, check }: SignInOptions<Session>,
): Promise<Result<Session>> {
  const asking: SignInState = { phase: 'working', words: 'Asking Cloudflare for a code.', elapsed: 0 };

  const signIn: Work<SignInState, Session> = async (move, signal) => {
    /** Shows a state that changes with the time, until the promise settles. */
    async function showWhile<T>(promise: Promise<T>, draw: (elapsed: number) => SignInState): Promise<T> {
      move(() => ({ state: draw(0) }));
      const stop = animate(look, signal, (elapsed) => move(() => ({ state: draw(elapsed) })));
      try {
        return await promise;
      } finally {
        stop();
      }
    }

    const asked = await showWhile(start(signal), (elapsed) => ({ ...asking, elapsed }));
    const outcome = await showWhile(asked.outcome, () => ({
      phase: 'waiting',
      signIn: asked,
      left: Math.max(0, asked.deadline.getTime() - Date.now()),
    }));
    // A person who wants another code has left this one, so there's nothing to check.
    if (signal.aborted) return;
    if (outcome === 'expired') return move(() => ({ state: { phase: 'expired' } }));
    const session = await showWhile(check(signal), (elapsed) => ({
      phase: 'working',
      words: 'Checking what Cloudflare granted.',
      elapsed,
    }));
    move((): Next<SignInState, Session> =>
      session === undefined ? { state: { phase: 'refused' } } : { state: { phase: 'ended' }, answer: session },
    );
  };

  return show<SignInState, Session>({
    initial: asking,
    start: signIn,
    render: (state, size) => drawSignIn(state, size, look),
    update(state, key) {
      const canAskAgain = state.phase !== 'working' && isKey(key, 'enter');
      return canAskAgain ? { state: asking, work: signIn } : { state };
    },
    // A code left in the scrollback would no longer work.
    stop: () => ({ phase: 'ended' }),
  });
}

function drawSignIn(state: SignInState, size: Size, look: Look): readonly Row[] {
  const top = drawStage({ title: 'Sign in to Cloudflare', stage: { name: 'Accounts', share: 1 / 3 }, columns: size.columns }, look);
  if (state.phase === 'ended') return top;
  if (state.phase === 'working') return pickFitting([[...top, ...drawWork(state.words, state.elapsed, look)]], size);
  const keys = drawKeys(['Enter new code', 'Ctrl+C stop'], look);
  return pickFitting([[...top, ...drawRequest(state, look), ...keys]], size);
}

/** Draws what the person has to do now. */
function drawRequest(state: Exclude<SignInState, { phase: 'working' | 'ended' }>, look: Look): Row[] {
  const { paint, link } = look;
  const name = paint('strong', SWITCH);
  const drawNotice = (text: string) => drawCallout('unknown', [{ lead: MARGIN, text }], look);
  if (state.phase === 'expired') return drawNotice('The code expired. Press Enter for a new one.');
  if (state.phase === 'refused') {
    return drawNotice(
      `Cloudflare signed you in without permission to create API tokens. Press Enter to sign in again, and turn on the ${name} switch before you approve.`,
    );
  }
  return [
    { lead: MARGIN, text: 'Open this link in your browser and enter the code.' },
    BLANK,
    { lead: MARGIN, text: link(state.signIn.link) },
    BLANK,
    drawSetting('Code', paint('code', state.signIn.code), look),
    { lead: MARGIN, text: `The code expires in ${formatClock(state.left)}.` },
    BLANK,
    ...drawNotice(
      `On Cloudflare's page, turn on the ${name} switch before you approve. It starts off, and setup needs it to create the deploy token.`,
    ),
  ];
}
