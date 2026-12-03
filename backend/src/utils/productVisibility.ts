type ProductVisibilityData = {
  status?: unknown;
  keepVisibleToStudents?: unknown;
} | null | undefined;

export function isProductHiddenFromStudents(product: ProductVisibilityData): boolean {
  const status = typeof product?.status === 'string' ? product.status : undefined;

  if (status === 'archived') {
    return product?.keepVisibleToStudents !== true;
  }

  return status === 'draft' || status === 'offline';
}

export function isProductUnavailableForCheckout(product: ProductVisibilityData): boolean {
  const status = typeof product?.status === 'string' ? product.status : undefined;
  return status === 'archived' || status === 'draft' || status === 'offline';
}
