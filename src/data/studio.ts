import type { Branch } from '../types/lead';

interface BranchDetails {
  address: string;
  phone: string;
}

/** What the bill says about the studio. Anything left empty is not printed. */
export const STUDIO = {
  name: 'Vyuooha Tattoo Studio',
  website: 'vyuoohatattoostudio.com',
  /** Only when the studio is registered for GST */
  gstin: '',
  branches: {
    Coimbatore: {
      address:
        'Second Floor, Avaram Palayam Rd, Opposite Ramakrishna Hospital, Siddhapudur, Balasundaram Layout, Balaji Nagar, Coimbatore – 641044',
      phone: '',
    },
    Ramanathapuram: {
      address: 'No. 417, Second Floor, Vandikkara Street, Chalai Bazar, Ramanathapuram – 623501',
      phone: '',
    },
  } satisfies Record<Branch, BranchDetails> as Record<Branch, BranchDetails>,
};

/** The lines at the foot of a branch's bill. */
export function studioLines(branch: Branch): string[] {
  const { address, phone } = STUDIO.branches[branch];
  return [
    `${STUDIO.name}, ${address || branch}`,
    [phone && `Phone ${phone}`, STUDIO.website, STUDIO.gstin && `GSTIN ${STUDIO.gstin}`]
      .filter(Boolean)
      .join('  |  '),
  ];
}
