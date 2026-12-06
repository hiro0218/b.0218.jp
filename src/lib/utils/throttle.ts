function throttle<A extends Array<unknown>>(callback: (...args: A) => void): (...args: A) => void {
  let isScheduled = false;

  return (...args) => {
    if (!isScheduled) {
      isScheduled = true;
      window.requestAnimationFrame(() => {
        callback(...args);
        isScheduled = false;
      });
    }
  };
}

export default throttle;
