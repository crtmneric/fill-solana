export type PresetWallet = {
  label: string;
  hint: string;
  address: string;
};

export const PRESET_WALLETS: PresetWallet[] = [
  {
    label: "Trader",
    hint: "thin mints",
    address: "5anmkDHciDB9uVfMVNy1pckYyow3pe7wyhV5bWzwCG6J",
  },
  {
    label: "Desk",
    hint: "heavy flow",
    address: "AgmLJBMDCqWynYnQiPCuj9ewsNNsBJXyzoUhD9LJzN51",
  },
  {
    label: "Machine",
    hint: "a bot",
    address: "FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT",
  },
];
