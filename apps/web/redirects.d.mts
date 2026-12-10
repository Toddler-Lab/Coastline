export interface RedirectRule {
  source: string;
  destination: string;
  permanent: true;
}

export declare const V3_REDIRECTS: RedirectRule[];
