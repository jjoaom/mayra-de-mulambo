import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { services } from '../config/services';
import { optionDomId, toggleOption, type BookingDetails, type Selection } from './booking';
import { CLOSE_MS, OPEN_MS, prefersReducedMotion } from './bookingMotion';

/**
 * Estado compartilhado pela seção única "Catálogo de Tiragens / Marque sua
 * consulta": qual visão está no ar, a troca animada entre elas e tudo o que
 * o visitante marcou ou escreveu (preservado ao voltar para o catálogo).
 */

type BookingView = 'catalog' | 'booking';
type BookingTransition = 'opening' | 'closing' | null;

type BookingContextValue = {
  selection: Selection;
  details: BookingDetails;
  /** Serviço destacado por alguns instantes depois de escolhido num card. */
  flashId: string | null;
  view: BookingView;
  transition: BookingTransition;
  /**
   * Abre o painel de agendamento. Com `serviceId` (clique num card), marca a
   * opção única e leva o foco até a opção do serviço; sem argumento, só leva
   * ao topo do painel.
   */
  openBooking: (serviceId?: string) => void;
  /** Volta ao catálogo mantendo as escolhas. */
  openCatalog: () => void;
  /** Apelido de `openBooking(serviceId)` usado pelos cards do catálogo. */
  chooseService: (serviceId: string) => void;
  toggle: (serviceId: string, optionIndex: number) => void;
  setName: (value: string) => void;
  setQuestions: (value: string) => void;
  setSchedule: (value: string) => void;
  toggleUrgent: () => void;
  reset: () => void;
};

const EMPTY_DETAILS: BookingDetails = { name: '', questions: '', schedule: '', urgent: false };
const SECTION_ID = 'consultas';
const CATALOG_CTA_ID = 'abrir-agendamento';

const BookingContext = createContext<BookingContextValue | null>(null);

function scrollToSection(behavior: ScrollBehavior) {
  document.getElementById(SECTION_ID)?.scrollIntoView({ behavior, block: 'start' });
}

/** Foca a opção do serviço (ou a primeira) e a centraliza na tela. */
function focusServiceOption(serviceId: string, selection: Selection) {
  const index = selection[serviceId] ?? 0;
  const target = document.getElementById(optionDomId(serviceId, index));
  if (!target) return;
  target.focus({ preventScroll: true });
  target.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: 'center',
  });
}

export function BookingProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection>({});
  const [details, setDetails] = useState<BookingDetails>(EMPTY_DETAILS);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [view, setView] = useState<BookingView>(() =>
    typeof window !== 'undefined' && window.location.hash === '#agendar' ? 'booking' : 'catalog',
  );
  const [transition, setTransition] = useState<BookingTransition>(null);
  /** Serviço cuja opção deve receber o foco assim que o painel aparecer. */
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  /** Ao voltar ao catálogo, devolve o foco ao botão "Marque sua consulta". */
  const [refocusCatalog, setRefocusCatalog] = useState(false);
  /** Ao abrir sem vir de um card, leva o foco ao título do painel. */
  const [refocusHeading, setRefocusHeading] = useState(false);

  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const flashTimer = useRef<number | null>(null);
  const swapTimer = useRef<number | null>(null);

  useEffect(() => {
    if (window.location.hash === '#agendar') setView('booking');
  }, []);

  useEffect(
    () => () => {
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
      if (swapTimer.current !== null) window.clearTimeout(swapTimer.current);
    },
    [],
  );

  const flash = useCallback((serviceId: string) => {
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    setFlashId(serviceId);
    flashTimer.current = window.setTimeout(() => setFlashId(null), 2200);
  }, []);

  const clearSwapTimer = () => {
    if (swapTimer.current !== null) {
      window.clearTimeout(swapTimer.current);
      swapTimer.current = null;
    }
  };

  /* Depois que o painel monta, leva o foco (e a rolagem) até a opção pedida */
  useEffect(() => {
    if (view !== 'booking' || !pendingFocus) return;
    const serviceId = pendingFocus;
    const raf = requestAnimationFrame(() => {
      focusServiceOption(serviceId, selectionRef.current);
      setPendingFocus(null);
    });
    return () => cancelAnimationFrame(raf);
  }, [view, pendingFocus]);

  /* Depois que o painel monta, o foco vai para o título ou para a opção pedida */
  useEffect(() => {
    if (view !== 'booking' || !refocusHeading) return;
    if (!pendingFocus) document.getElementById('agendar-titulo')?.focus({ preventScroll: true });
    setRefocusHeading(false);
  }, [view, refocusHeading, pendingFocus]);

  /* Ao voltar ao catálogo, o botão que abriu o painel some; devolve o foco a ele */
  useEffect(() => {
    if (view !== 'catalog' || !refocusCatalog) return;
    document.getElementById(CATALOG_CTA_ID)?.focus({ preventScroll: true });
    setRefocusCatalog(false);
  }, [view, refocusCatalog]);

  const openBooking = useCallback(
    (serviceId?: string) => {
      const reduce = prefersReducedMotion();
      const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth';

      if (serviceId) {
        const service = services.find((item) => item.id === serviceId);
        if (!service) return;
        if (service.options.length === 1) {
          setSelection((current) => ({ ...current, [serviceId]: 0 }));
        }
        flash(serviceId);
      }

      /* Painel já aberto: só rola e foca */
      if (view === 'booking') {
        if (transition === 'opening') return;
        if (serviceId) focusServiceOption(serviceId, selectionRef.current);
        else scrollToSection(behavior);
        return;
      }
      /* Animação em andamento: ignora cliques repetidos */
      if (transition) return;

      if (!serviceId) scrollToSection(behavior);
      setPendingFocus(serviceId ?? null);
      if (!serviceId) setRefocusHeading(true);

      if (reduce) {
        setView('booking');
        return;
      }

      setTransition('opening');
      clearSwapTimer();
      swapTimer.current = window.setTimeout(() => {
        swapTimer.current = null;
        setTransition(null);
        setView('booking');
      }, OPEN_MS);
    },
    [view, transition, flash],
  );

  const openCatalog = useCallback(() => {
    const reduce = prefersReducedMotion();
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth';

    if (view === 'catalog') {
      scrollToSection(behavior);
      return;
    }
    if (transition) return;

    scrollToSection(behavior);
    setRefocusCatalog(true);

    if (reduce) {
      setView('catalog');
      return;
    }

    setTransition('closing');
    clearSwapTimer();
    swapTimer.current = window.setTimeout(() => {
      swapTimer.current = null;
      setTransition(null);
      setView('catalog');
    }, CLOSE_MS);
  }, [view, transition]);

  const toggle = useCallback((serviceId: string, optionIndex: number) => {
    setSelection((current) => toggleOption(current, serviceId, optionIndex));
  }, []);

  const setName = useCallback((value: string) => {
    setDetails((current) => ({ ...current, name: value }));
  }, []);
  const setQuestions = useCallback((value: string) => {
    setDetails((current) => ({ ...current, questions: value }));
  }, []);
  const setSchedule = useCallback((value: string) => {
    setDetails((current) => ({ ...current, schedule: value }));
  }, []);
  const toggleUrgent = useCallback(() => {
    setDetails((current) => ({ ...current, urgent: !current.urgent }));
  }, []);

  const reset = useCallback(() => {
    setSelection({});
    setDetails(EMPTY_DETAILS);
    setFlashId(null);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
  }, []);

  const value = useMemo<BookingContextValue>(
    () => ({
      selection,
      details,
      flashId,
      view,
      transition,
      openBooking,
      openCatalog,
      chooseService: openBooking,
      toggle,
      setName,
      setQuestions,
      setSchedule,
      toggleUrgent,
      reset,
    }),
    [
      selection,
      details,
      flashId,
      view,
      transition,
      openBooking,
      openCatalog,
      toggle,
      setName,
      setQuestions,
      setSchedule,
      toggleUrgent,
      reset,
    ],
  );

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking(): BookingContextValue {
  const context = useContext(BookingContext);
  if (!context) throw new Error('useBooking precisa estar dentro de BookingProvider');
  return context;
}
