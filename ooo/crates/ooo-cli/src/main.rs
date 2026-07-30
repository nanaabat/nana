use std::path::PathBuf;

use std::net::SocketAddr;

use clap::{Parser, Subcommand};
use ooo_api;
use ooo_replay::{diff_configurations, replay, replay_until};
use ooo_store::{read_project_id, DataRoot, ProjectStore};
use ooo_types::{content_hash, Record};
use ooo_viz::render_html;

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
    Project {
        #[command(subcommand)]
        command: ProjectCommands,
    },
    /// Append a record to a local project store
    Submit {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(short, long)]
        file: PathBuf,
    },
    Config {
        #[command(subcommand)]
        command: ConfigCommands,
    },
    Pool {
        #[command(subcommand)]
        command: PoolCommands,
    },
    Identity {
        #[command(subcommand)]
        command: IdentityCommands,
    },
    /// Start the OOO HTTP API (MVP 0 daemon)
    Serve {
        #[arg(long, default_value = "8080")]
        port: u16,
        #[arg(long, env = "OOO_DATA_DIR", default_value = ".ooo-data")]
        data_dir: PathBuf,
    },
}

#[derive(Subcommand)]
enum ConfigCommands {
    /// Replay timeline and print Configuration JSON
    Get {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(long, default_value = "tl_main")]
        timeline: String,
        /// Record id or `head` (default)
        #[arg(long, default_value = "head")]
        at: String,
        #[arg(long)]
        visualize: Option<PathBuf>,
    },
    /// Diff configuration between two records on a timeline
    Diff {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(long, default_value = "tl_main")]
        timeline: String,
        #[arg(long)]
        from: String,
        #[arg(long)]
        to: String,
    },
}

#[derive(Subcommand)]
enum ProjectCommands {
    /// Create project directory with project.json and empty stores
    Init {
        #[arg(short, long)]
        dir: PathBuf,
        #[arg(long)]
        project_id: String,
    },
}

#[derive(Subcommand)]
enum PoolCommands {
    /// Store blob bytes; verifies content hash
    Put {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(long)]
        hash: Option<String>,
        #[arg(short, long)]
        file: PathBuf,
    },
    /// Check whether a content hash exists in the pool
    Has {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(long)]
        hash: String,
    },
    /// Print SHA256 content hash for a file
    Hash {
        #[arg(short, long)]
        file: PathBuf,
    },
}

#[derive(Subcommand)]
enum IdentityCommands {
    /// Resolve native_ref to NodeId (mint if new)
    Resolve {
        #[arg(short, long)]
        project_dir: PathBuf,
        #[arg(long)]
        native_ref: String,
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
        Commands::Project { command } => match command {
            ProjectCommands::Init { dir, project_id } => {
                let store = ProjectStore::init(&dir, project_id.clone())?;
                println!("project: {} at {}", store.project_id, dir.display());
            }
        },
        Commands::Submit { project_dir, file } => {
            let raw = std::fs::read_to_string(&file)?;
            let record: Record = serde_json::from_str(&raw)?;
            let project_id = resolve_project_id(&project_dir, &record.project_id)?;
            let mut store = ProjectStore::open(&project_dir, project_id)?;
            let outcome = store.append(record)?;
            if outcome.concurrent {
                println!(
                    "submitted: {} (CONCURRENT_SUBMIT auto-fork → {})",
                    outcome.record_id, outcome.timeline_id
                );
            } else {
                println!("submitted: {}", outcome.record_id);
            }
        }
        Commands::Config { command } => match command {
            ConfigCommands::Get {
                project_dir,
                timeline,
                at,
                visualize,
            } => {
                let project_id = resolve_project_id(&project_dir, "proj_unknown")?;
                let store = ProjectStore::open(&project_dir, project_id)?;
                let records = store.list_timeline(&timeline)?;
                let config = if at == "head" {
                    replay(&records)
                } else {
                    replay_until(&records, Some(&at))
                };
                if let Some(out) = visualize {
                    let html = render_html(&config);
                    std::fs::write(&out, html)?;
                    eprintln!("wrote preview: {}", out.display());
                }
                println!("{}", serde_json::to_string_pretty(&config)?);
            }
            ConfigCommands::Diff {
                project_dir,
                timeline,
                from,
                to,
            } => {
                let project_id = resolve_project_id(&project_dir, "proj_unknown")?;
                let store = ProjectStore::open(&project_dir, project_id)?;
                let records = store.list_timeline(&timeline)?;
                let from_cfg = if from == "head" {
                    replay(&records)
                } else {
                    replay_until(&records, Some(&from))
                };
                let to_cfg = if to == "head" {
                    replay(&records)
                } else {
                    replay_until(&records, Some(&to))
                };
                let diff = diff_configurations(&from_cfg, &to_cfg);
                println!("{}", serde_json::to_string_pretty(&diff)?);
            }
        },
        Commands::Pool { command } => match command {
            PoolCommands::Put {
                project_dir,
                hash,
                file,
            } => {
                let bytes = std::fs::read(&file)?;
                let content_hash = hash.unwrap_or_else(|| content_hash(&bytes));
                let project_id = resolve_project_id(&project_dir, "proj_unknown")?;
                let store = ProjectStore::open(&project_dir, project_id)?;
                store.pool_put(&content_hash, &bytes)?;
                println!("stored: {content_hash}");
            }
            PoolCommands::Has {
                project_dir,
                hash,
            } => {
                let project_id = resolve_project_id(&project_dir, "proj_unknown")?;
                let store = ProjectStore::open(&project_dir, project_id)?;
                let exists = store.pool_has(&hash)?;
                println!("{}", if exists { "true" } else { "false" });
            }
            PoolCommands::Hash { file } => {
                let bytes = std::fs::read(&file)?;
                println!("{}", content_hash(&bytes));
            }
        },
        Commands::Identity { command } => match command {
            IdentityCommands::Resolve {
                project_dir,
                native_ref,
            } => {
                let project_id = resolve_project_id(&project_dir, "proj_unknown")?;
                let mut store = ProjectStore::open(&project_dir, project_id)?;
                let node_id = store.resolve_node(&native_ref)?;
                println!("{node_id}");
            }
        },
        Commands::Serve { port, data_dir } => {
            let data = DataRoot::new(&data_dir)?;
            let addr: SocketAddr = format!("0.0.0.0:{port}").parse()?;
            eprintln!("data dir: {}", data_dir.display());
            let rt = tokio::runtime::Runtime::new()?;
            rt.block_on(ooo_api::serve(data, addr))?;
        }
    }
    Ok(())
}

fn resolve_project_id(
    dir: &PathBuf,
    fallback: &str,
) -> Result<String, Box<dyn std::error::Error>> {
    Ok(read_project_id(dir)?
        .unwrap_or_else(|| fallback.to_string()))
}
