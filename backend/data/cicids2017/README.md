# CIC-IDS2017 Dataset Placement Directory

Place one or more genuine **CIC-IDS2017** `MachineLearningCVE` CSV files in this directory before running `python -m ml.train_model`.

## How to Obtain CIC-IDS2017
1. Visit the **Canadian Institute for Cybersecurity (UNB)** official dataset page:
   https://www.unb.ca/cic/datasets/ids-2017.html
2. Download the **GeneratedLabelledFlows / MachineLearningCSV.zip** archive.
3. Extract CSV files such as:
   - `Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv`
   - `Friday-WorkingHours-Afternoon-PortScan.pcap_ISCX.csv`
   - `Wednesday-workingHours.pcap_ISCX.csv`
   into `backend/data/cicids2017/`.
4. Run training from `backend/`:
   ```bash
   python -m ml.train_model
   ```

> **Note:** CyberShield AI never silently substitutes synthetic data when CIC-IDS2017 files are absent.
