import Form from 'next/form';

export function SearchBox({ defaultValue = '', autoFocus = false }: { defaultValue?: string; autoFocus?: boolean }) {
  return (
    <Form action="/search" className="flex w-full gap-2" role="search">
      <label htmlFor="q" className="sr-only">Search a product or paste a link</label>
      <input
        id="q"
        name="q"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder="Search a product, or paste a Shopee / Lazada link"
        className="field flex-1 rounded-full! px-4!"
        autoComplete="off"
        enterKeyHint="search"
      />
      <button type="submit" className="btn shrink-0">Compare</button>
    </Form>
  );
}
