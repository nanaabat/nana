use std::path::PathBuf;

use clap::{Parser, Subcommand};
use ooo_replay::replay_spatial;
use ooo_store::ProjectStore;
use ooo_types::Record;

#[derive(Parser)]
#[command(name = "ooo", about = "OOO Core CLI — Step 0")]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Validate a record JSON file against ooo-types
    Validate {
        #[arg(short, long)]
        file: PathBuf,
    },
    /// Append a record to a local project store
    Submit {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(short, long)]
        file: PathBuf,
    },
    /// Replay timeline and print spatial configuration JSON
    Config {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(long, default_value = "tl_main")]
        timeline: String,
    },
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let cli = Cli::parse();
    match cli.command {
        Commands::Validate { file } => {
            let raw = std::fs::read_to_string(&file)?;
            let record: Record = serde_json::from_str(&raw)?;
            println!("ok: {}", record.id);
        }
        Commands::Submit { project_dir, file } => {
            let raw = std::fs::read_to_string(&file)?;
            let record: Record = serde_json::from_str(&raw)?;
            let project_id = record.project_id.clone();
            let mut store = ProjectStore::open(&project_dir, project_id)?;
            let id = store.append(record)?;
            println!("submitted: {id}");
        }
        Commands::Config {
            project_dir,
            timeline,
        } => {
            let project_id = read_project_id(&project_dir)?;
            let store = ProjectStore::open(&project_dir, project_id)?;
            let records = store.list_timeline(&timeline)?;
            let config = replay_spatial(&records);
            println!("{}", serde_json::to_string_pretty(&config.transforms)?);
        }
    }
    Ok(())
}

fn read_project_id(dir: &PathBuf) -> Result<String, Box<dyn std::error::Error>> {
    let meta = dir.join("project.json");
    if meta.exists() {
        let v: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(meta)?)?;
        return Ok(v["project_id"]
            .as_str()
            .unwrap_or("proj_unknown")
            .to_string());
    }
    Ok("proj_unknown".to_string())
}
