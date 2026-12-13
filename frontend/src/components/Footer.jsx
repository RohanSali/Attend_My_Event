import { useRouter } from "../contexts/RouterContext";
import { useAuth } from "../contexts/AuthContext";

export default function Footer() {
  const { navigate } = useRouter();
  const { user } = useAuth();

  return (
    <footer className="w-full border-t border-[#dce3ea] bg-white">
      <div className="flex flex-col sm:flex-row min-h-[54px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 py-3 text-[11px] text-[#788694]">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 text-[13px] font-bold tracking-[-0.6px] text-[#52677b] hover:text-[#17324d] transition-colors cursor-pointer"
        >
          <span
            className="grid size-5 place-items-center rounded-[7px_7px_7px_2px] bg-[#2f6f96] text-[14px] font-bold tracking-[-1.5px] text-white"
            aria-hidden="true"
          >
            a
          </span>
          <span>
            attend<span className="font-medium text-[#2f6f96]">my</span>event
          </span>
        </button>

        <div className="flex flex-col items-center gap-1 sm:items-end">
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-1 text-[11px] text-center sm:text-right">
            {user && (
              <button
                type="button"
                onClick={() => navigate("/subscription")}
                className="font-medium text-[#2f6f96] hover:text-[#17324d] transition-colors cursor-pointer"
              >
                Subscription
              </button>
            )}
            <span className="text-[#556575]">
              AttendMyEvent is a platform for connecting people.
            </span>
          </div>
          <span className="text-[10px] text-[#788694]">
            Created by Rohan Jagdish Sali
          </span>
        </div>
      </div>
    </footer>
  );
}
