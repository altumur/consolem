import { useKept } from "../../../core/kept";

/** «Скорость стрелок», 1…10: одна на все камеры. */
export const useSpeed = () => useKept("ptz.speed", 5);
