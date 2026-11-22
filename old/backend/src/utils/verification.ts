/** Known verification screens, including Shopee's failure message on ordinary URLs. */
export function hasVerificationMessage(text: string): boolean {
  return /verify (?:that )?you are human|slide to verify|unusual traffic|security verification|complete the captcha|verification (?:can't|can’t|cannot|couldn't|couldn’t|could not) be completed/i
    .test(text.replace(/\s+/g, ' '));
}
